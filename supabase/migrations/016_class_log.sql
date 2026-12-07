-- 016: Class log on the calendar (coach only): mark a day's class as done / missed / cancelled,
-- write what was trained, and optionally count it on the client's package.
-- Safe to run more than once.

create table if not exists public.class_logs (
    id uuid primary key default gen_random_uuid(),
    trainer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
    client_id uuid not null references public.profiles(id) on delete cascade,
    class_date date not null,
    status text not null default 'done' check (status in ('done', 'missed', 'cancelled')),
    note text check (note is null or length(note) <= 3000),
    usage_id uuid references public.package_usage(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (client_id, class_date)
);
create index if not exists class_logs_client_idx on public.class_logs (client_id, class_date desc);

alter table public.class_logs enable row level security;
drop policy if exists class_logs_coach on public.class_logs;
create policy class_logs_coach on public.class_logs
    for select to authenticated
    using (trainer_id = (select auth.uid()) and public.is_trainer_of(client_id));

-- Save (create or update) the class of one day. p_count: count it on the active package.
create or replace function public.save_class_log(p_client uuid, p_date date, p_status text, p_note text, p_count boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_log public.class_logs%rowtype;
    v_package uuid;
    v_usage uuid;
begin
    if not public.is_trainer_of(p_client) then raise exception 'Client not found'; end if;
    if p_date is null then raise exception 'Choose a date'; end if;
    if p_status not in ('done', 'missed', 'cancelled') then raise exception 'Invalid status'; end if;

    insert into public.class_logs (trainer_id, client_id, class_date, status, note)
    values (auth.uid(), p_client, p_date, p_status, nullif(left(trim(coalesce(p_note, '')), 3000), ''))
    on conflict (client_id, class_date) do update
        set status = excluded.status, note = excluded.note, trainer_id = excluded.trainer_id, updated_at = now()
    returning * into v_log;

    if p_status = 'done' and coalesce(p_count, false) then
        if v_log.usage_id is null then
            select p.id into v_package
            from public.session_packages p
            where p.client_id = p_client and p.trainer_id = auth.uid() and p.status = 'active'
              and p.starts_on <= p_date
              and p.used_before + (select count(*) from public.package_usage u where u.package_id = p.id) < p.total_sessions
            order by p.created_at
            limit 1;
            if v_package is not null then
                insert into public.package_usage (package_id, used_on, note)
                values (v_package, p_date, 'Calendar')
                returning id into v_usage;
                update public.class_logs set usage_id = v_usage where id = v_log.id;
            end if;
        end if;
    elsif v_log.usage_id is not null then
        delete from public.package_usage where id = v_log.usage_id;
        update public.class_logs set usage_id = null where id = v_log.id;
    end if;
end;
$$;

-- Remove a day's class log (and give the package session back).
create or replace function public.delete_class_log(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_log public.class_logs%rowtype;
begin
    select * into v_log from public.class_logs where id = p_id and trainer_id = auth.uid();
    if not found or not public.is_trainer_of(v_log.client_id) then raise exception 'Not found'; end if;
    if v_log.usage_id is not null then delete from public.package_usage where id = v_log.usage_id; end if;
    delete from public.class_logs where id = p_id;
end;
$$;

revoke all on function public.save_class_log(uuid, date, text, text, boolean) from public, anon;
revoke all on function public.delete_class_log(uuid) from public, anon;
grant execute on function public.save_class_log(uuid, date, text, text, boolean) to authenticated;
grant execute on function public.delete_class_log(uuid) to authenticated;
