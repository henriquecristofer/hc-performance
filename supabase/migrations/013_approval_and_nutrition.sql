-- 013: New athletes wait for the coach's approval + simple nutrition (water and daily habits).
-- Safe to run more than once.

-- ===========================================================================
-- 1) Approval: new signups join as 'pending' until the coach approves them.
-- ===========================================================================
alter table public.trainer_clients drop constraint if exists trainer_clients_status_check;
alter table public.trainer_clients add constraint trainer_clients_status_check
    check (status in ('active', 'inactive', 'pending'));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    v_coach uuid;
begin
    insert into public.profiles (id, full_name, role)
    values (
        new.id,
        left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
        'student'::public.user_role
    );

    v_coach := public.default_coach_id();
    if v_coach is not null and v_coach <> new.id then
        insert into public.trainer_clients (trainer_id, client_id, status)
        values (v_coach, new.id, 'pending')
        on conflict (trainer_id, client_id) do nothing;
    end if;
    return new;
end;
$$;

-- Coach: athletes waiting for approval (name and email, so the coach knows who it is).
create or replace function public.pending_clients()
returns table (client_id uuid, full_name text, email text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
    select tc.client_id, p.full_name, u.email::text, tc.created_at
    from public.trainer_clients tc
    join public.profiles p on p.id = tc.client_id
    left join auth.users u on u.id = tc.client_id
    where tc.trainer_id = auth.uid() and tc.status = 'pending'
    order by tc.created_at desc;
$$;
revoke all on function public.pending_clients() from public, anon;
grant execute on function public.pending_clients() to authenticated;

-- Coach: approve (active) or decline (inactive). Also used to activate/deactivate.
create or replace function public.set_client_status(p_client uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    if p_status not in ('active', 'inactive') then
        raise exception 'Invalid status';
    end if;

    update public.trainer_clients
    set status = p_status
    where trainer_id = auth.uid() and client_id = p_client;

    if not found then
        raise exception 'Client not found';
    end if;
end;
$$;

-- ===========================================================================
-- 2) Simple nutrition: the coach sets a water goal and a few daily habits;
--    the athlete ticks them each day.
-- ===========================================================================
create table if not exists public.nutrition_plans (
    client_id uuid primary key references public.profiles(id) on delete cascade,
    water_ml int not null default 2500 check (water_ml between 500 and 8000),
    habits jsonb not null default '[]'::jsonb check (jsonb_typeof(habits) = 'array' and jsonb_array_length(habits) <= 10),
    notes text check (notes is null or length(notes) <= 3000),
    updated_by uuid default auth.uid() references public.profiles(id),
    updated_at timestamptz not null default now()
);

create table if not exists public.nutrition_days (
    client_id uuid not null references public.profiles(id) on delete cascade,
    day date not null,
    water_ml int not null default 0 check (water_ml between 0 and 10000),
    habits_done jsonb not null default '[]'::jsonb check (jsonb_typeof(habits_done) = 'array'),
    updated_at timestamptz not null default now(),
    primary key (client_id, day)
);

alter table public.nutrition_plans enable row level security;
alter table public.nutrition_days enable row level security;

drop policy if exists nutrition_plans_read on public.nutrition_plans;
create policy nutrition_plans_read on public.nutrition_plans
    for select to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

drop policy if exists nutrition_plans_write on public.nutrition_plans;
create policy nutrition_plans_write on public.nutrition_plans
    for all to authenticated
    using (public.is_trainer_of(client_id))
    with check (public.is_trainer_of(client_id));

drop policy if exists nutrition_days_access on public.nutrition_days;
create policy nutrition_days_access on public.nutrition_days
    for all to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id))
    with check (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

-- ===========================================================================
-- 3) Morning reminders: also tell the coach about athletes waiting for approval.
-- ===========================================================================
create or replace function public.push_reminders_due(p_secret text)
returns table (endpoint text, p256dh text, auth text, lang text, kind text, data jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
    v_today date := (now() at time zone 'Asia/Qatar')::date;
    v_week date := date_trunc('week', (now() at time zone 'Asia/Qatar'))::date;
begin
    if p_secret is null or p_secret is distinct from (select value from private.app_settings where key = 'cron_secret') then
        raise exception 'Not allowed';
    end if;

    -- Athletes: workout scheduled today and not done yet.
    return query
    select s.endpoint, s.p256dh, s.auth, s.lang, 'workout'::text, jsonb_build_object('day', min(d.title))
    from public.scheduled_workouts w
    join public.workout_days d on d.id = w.workout_day_id
    join public.push_subscriptions s on s.user_id = w.client_id
    where w.scheduled_date = v_today
      and not exists (select 1 from public.workout_sessions ws
                      where ws.client_id = w.client_id and ws.completed_at is not null
                        and (ws.completed_at at time zone 'Asia/Qatar')::date = v_today)
    group by s.endpoint, s.p256dh, s.auth, s.lang;

    -- Athletes: on Saturday, weekly check-in still missing.
    if extract(isodow from v_today) = 6 then
        return query
        select s.endpoint, s.p256dh, s.auth, s.lang, 'checkin'::text, '{}'::jsonb
        from public.push_subscriptions s
        join public.profiles p on p.id = s.user_id and p.role <> 'trainer'
        where exists (select 1 from public.trainer_clients tc where tc.client_id = s.user_id and tc.status = 'active')
          and not exists (select 1 from public.weekly_checkins c where c.client_id = s.user_id and c.week_start = v_week);
    end if;

    -- Coaches: today's sessions, packages that need attention, athletes waiting for approval.
    return query
    with stats as (
        select tc.trainer_id,
            (select count(*) from public.scheduled_workouts w
             where w.scheduled_date = v_today and w.client_id in
                (select client_id from public.trainer_clients x where x.trainer_id = tc.trainer_id and x.status = 'active')) as sessions,
            (select count(*) from public.session_packages p
             where p.trainer_id = tc.trainer_id and p.status = 'active'
               and (p.total_sessions - p.used_before - (select count(*) from public.package_usage u where u.package_id = p.id) <= 2
                    or (p.expires_on is not null and p.expires_on <= v_today + 7))) as packages,
            (select count(*) from public.trainer_clients x where x.trainer_id = tc.trainer_id and x.status = 'pending') as pending
        from (select distinct trainer_id from public.trainer_clients) tc
    )
    select s.endpoint, s.p256dh, s.auth, s.lang, 'coach'::text,
           jsonb_build_object('sessions', st.sessions, 'packages', st.packages, 'pending', st.pending)
    from stats st
    join public.push_subscriptions s on s.user_id = st.trainer_id
    where st.sessions > 0 or st.packages > 0 or st.pending > 0;
end;
$$;

revoke all on function public.push_reminders_due(text) from public;
grant execute on function public.push_reminders_due(text) to anon, authenticated;
