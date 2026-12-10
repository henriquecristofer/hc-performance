-- 045: Health questionnaire (anamnesis) the coach sends to a client by link.
-- The client answers without logging in (works for in-person clients too); the coach sees the answers in the client's profile.
-- Safe to run more than once.

create table if not exists public.health_questionnaires (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles(id) on delete cascade,
    trainer_id uuid not null references public.profiles(id) on delete cascade,
    code text not null unique,
    answers jsonb,
    lang text,
    created_at timestamptz not null default now(),
    submitted_at timestamptz,
    expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists health_questionnaires_client_idx on public.health_questionnaires (client_id, created_at desc);

alter table public.health_questionnaires enable row level security;

drop policy if exists health_q_read on public.health_questionnaires;
create policy health_q_read on public.health_questionnaires for select to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

drop policy if exists health_q_delete on public.health_questionnaires;
create policy health_q_delete on public.health_questionnaires for delete to authenticated
    using (public.is_trainer_of(client_id));

-- Coach: link code for one client. Reuses the open (unanswered, not expired) one.
create or replace function public.create_health_questionnaire(p_client uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
    v_code text;
begin
    if not public.is_trainer_of(p_client) then
        raise exception 'Client not found';
    end if;

    select code into v_code from public.health_questionnaires
    where client_id = p_client and submitted_at is null and expires_at > now()
    order by created_at desc limit 1;
    if v_code is not null then
        update public.health_questionnaires set expires_at = now() + interval '30 days' where code = v_code;
        return v_code;
    end if;

    loop
        v_code := lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
        exit when not exists (select 1 from public.health_questionnaires where code = v_code);
    end loop;

    insert into public.health_questionnaires (client_id, trainer_id, code)
    values (p_client, auth.uid(), v_code);
    return v_code;
end;
$$;
revoke all on function public.create_health_questionnaire(uuid) from public, anon;
grant execute on function public.create_health_questionnaire(uuid) to authenticated;

-- Anyone with the link: who it is for and whether it is still open.
create or replace function public.get_health_questionnaire(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
    select jsonb_build_object(
        'client_name', split_part(coalesce(c.full_name, ''), ' ', 1),
        'coach_name', t.full_name,
        'logo_path', b.logo_path,
        'submitted', q.submitted_at is not null,
        'expired', q.expires_at < now())
    from public.health_questionnaires q
    join public.profiles c on c.id = q.client_id
    join public.profiles t on t.id = q.trainer_id
    left join public.coach_brand b on b.trainer_id = q.trainer_id
    where q.code = lower(trim(p_code));
$$;
revoke all on function public.get_health_questionnaire(text) from public;
grant execute on function public.get_health_questionnaire(text) to anon, authenticated;

-- Anyone with the link: send the answers (once).
create or replace function public.submit_health_questionnaire(p_code text, p_answers jsonb, p_lang text)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_q public.health_questionnaires%rowtype;
    v_birth date;
begin
    select * into v_q from public.health_questionnaires where code = lower(trim(p_code)) for update;
    if not found or v_q.expires_at < now() then
        raise exception 'This link is not valid anymore';
    end if;
    if v_q.submitted_at is not null then
        raise exception 'This questionnaire was already sent';
    end if;
    if jsonb_typeof(p_answers) <> 'object' or octet_length(p_answers::text) > 20000 then
        raise exception 'Invalid answers';
    end if;

    update public.health_questionnaires
    set answers = p_answers, lang = left(p_lang, 5), submitted_at = now()
    where id = v_q.id;

    -- Fill the birth date in the client's info if the coach has not set it.
    begin
        v_birth := (p_answers->>'birth_date')::date;
    exception when others then
        v_birth := null;
    end;
    if v_birth is not null and v_birth between date '1920-01-01' and current_date then
        insert into public.client_info (trainer_id, client_id, birth_date, updated_at)
        values (v_q.trainer_id, v_q.client_id, v_birth, now())
        on conflict (trainer_id, client_id) do update
            set birth_date = coalesce(public.client_info.birth_date, excluded.birth_date);
    end if;
end;
$$;
revoke all on function public.submit_health_questionnaire(text, jsonb, text) from public;
grant execute on function public.submit_health_questionnaire(text, jsonb, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Check: should list the 3 functions.
select proname from pg_proc where proname in ('create_health_questionnaire', 'get_health_questionnaire', 'submit_health_questionnaire');
