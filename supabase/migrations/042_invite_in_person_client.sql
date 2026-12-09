-- 042: Give an in-person client (no account) access to the app.
-- The coach sends an invite link. When the client creates an account with it, everything recorded
-- for the in-person client (workouts, programs, calendar, InBody, notes, package...) moves to the new account.
-- Safe to run more than once.

alter table public.client_invites add column if not exists managed_client uuid references public.profiles(id) on delete cascade;

-- Coach: invite link for one in-person client. Returns the code (valid 30 days, single use).
create or replace function public.create_app_invite(p_client uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
    v_code text;
begin
    if not public.is_trainer_of(p_client) then
        raise exception 'Client not found';
    end if;
    if not exists (select 1 from public.profiles where id = p_client and is_managed) then
        raise exception 'This client already has an app account';
    end if;

    -- One open invite per client: close the old ones.
    update public.client_invites set revoked = true
    where trainer_id = auth.uid() and managed_client = p_client and used_at is null and not revoked;

    loop
        v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
        exit when not exists (select 1 from public.client_invites where code = v_code);
    end loop;

    insert into public.client_invites (trainer_id, code, managed_client, expires_at)
    values (auth.uid(), v_code, p_client, now() + interval '30 days');
    return v_code;
end;
$$;
revoke all on function public.create_app_invite(uuid) from public, anon;
grant execute on function public.create_app_invite(uuid) to authenticated;

-- Athlete: accept an invite. With an in-person invite, the client's history moves to this account.
create or replace function public.accept_client_invite(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_invite public.client_invites%rowtype;
    v_old uuid;
    v_name text;
    r record;
begin
    if v_uid is null then
        raise exception 'Please sign in first';
    end if;
    if (select role from public.profiles where id = v_uid) is distinct from 'student' then
        raise exception 'Only athlete accounts can accept invites';
    end if;

    select * into v_invite from public.client_invites where code = upper(trim(p_code)) for update;
    if not found or v_invite.revoked or v_invite.used_at is not null or v_invite.expires_at < now() then
        raise exception 'Invalid or expired invite code';
    end if;

    v_old := v_invite.managed_client;
    if v_old is not null and v_old <> v_uid and exists (select 1 from public.profiles where id = v_old and is_managed) then
        -- The new account was linked to the coach at sign-up: the in-person link replaces it.
        delete from public.trainer_clients where client_id = v_uid and trainer_id = v_invite.trainer_id;

        -- Move every row that points to the in-person client: foreign keys to profiles, and client_id columns.
        for r in
            select distinct c.conrelid::regclass::text as tbl, a.attname::text as col
            from pg_constraint c
            join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
            where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and array_length(c.conkey, 1) = 1
              and c.conrelid <> 'public.profiles'::regclass
            union
            select distinct format('%I.%I', table_schema, table_name), column_name::text
            from information_schema.columns
            where table_schema = 'public' and column_name = 'client_id' and data_type = 'uuid'
              and table_name in (select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE')
        loop
            begin
                execute format('update %s set %I = $1 where %I = $2', r.tbl, r.col, r.col) using v_uid, v_old;
            exception when unique_violation then
                -- The new account already has its own row there: keep it.
                execute format('delete from %s where %I = $1', r.tbl, r.col) using v_old;
            end;
        end loop;

        -- Keep the name the coach used if the new account has none.
        update public.profiles p set full_name = o.full_name
        from public.profiles o
        where p.id = v_uid and o.id = v_old and coalesce(trim(p.full_name), '') = '';

        begin
            delete from public.profiles where id = v_old;
        exception when others then
            -- Something still points to it: leave the empty in-person profile, it is no longer linked to the coach.
            null;
        end;
    else
        insert into public.trainer_clients (trainer_id, client_id, status)
        values (v_invite.trainer_id, v_uid, 'active')
        on conflict (trainer_id, client_id) do update set status = 'active';
    end if;

    update public.client_invites set used_by = v_uid, used_at = now() where id = v_invite.id;

    select full_name into v_name from public.profiles where id = v_invite.trainer_id;
    return coalesce(nullif(v_name, ''), 'your coach');
end;
$$;
revoke all on function public.accept_client_invite(text) from public, anon;
grant execute on function public.accept_client_invite(text) to authenticated;

-- Check: should show 1.
select count(*) as app_invites_ready from information_schema.columns
where table_schema = 'public' and table_name = 'client_invites' and column_name = 'managed_client';
