-- 041: Daily habits (water, steps, sleep) with goals per client, coach message on the monthly report,
--      and a birthday line in the coach's evening notification. Safe to run more than once.

-- ===========================================================================
-- 1) Daily habits: one row per client per day
-- ===========================================================================
create table if not exists public.habit_logs (
    client_id uuid not null references public.profiles(id) on delete cascade,
    day date not null,
    water_l numeric(4,2) check (water_l between 0 and 15),
    steps int check (steps between 0 and 100000),
    sleep_h numeric(3,1) check (sleep_h between 0 and 24),
    updated_at timestamptz not null default now(),
    primary key (client_id, day)
);
alter table public.habit_logs enable row level security;
-- The client and their coach can read and write.
drop policy if exists habit_logs_access on public.habit_logs;
create policy habit_logs_access on public.habit_logs for all to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id))
    with check (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

-- Goals: set by the coach, read by the client.
create table if not exists public.habit_goals (
    client_id uuid primary key references public.profiles(id) on delete cascade,
    water_l numeric(4,2) not null default 2.5 check (water_l between 0.5 and 10),
    steps int not null default 8000 check (steps between 1000 and 50000),
    sleep_h numeric(3,1) not null default 7 check (sleep_h between 4 and 12),
    updated_at timestamptz not null default now()
);
alter table public.habit_goals enable row level security;
drop policy if exists habit_goals_read on public.habit_goals;
create policy habit_goals_read on public.habit_goals for select to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));
drop policy if exists habit_goals_write on public.habit_goals;
create policy habit_goals_write on public.habit_goals for all to authenticated
    using (public.is_trainer_of(client_id))
    with check (public.is_trainer_of(client_id));

-- ===========================================================================
-- 2) Coach message on the monthly report (so the client sees it too)
-- ===========================================================================
create table if not exists public.report_messages (
    client_id uuid not null references public.profiles(id) on delete cascade,
    month text not null check (month ~ '^\d{4}-\d{2}$'),
    message text not null default '' check (length(message) <= 2000),
    updated_at timestamptz not null default now(),
    primary key (client_id, month)
);
alter table public.report_messages enable row level security;
drop policy if exists report_messages_read on public.report_messages;
create policy report_messages_read on public.report_messages for select to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));
drop policy if exists report_messages_write on public.report_messages;
create policy report_messages_write on public.report_messages for all to authenticated
    using (public.is_trainer_of(client_id))
    with check (public.is_trainer_of(client_id));

-- ===========================================================================
-- 3) Evening reminders (20:00 Qatar): same as 040, plus tomorrow's birthdays for the coach
-- ===========================================================================
create or replace function public.push_reminders_due(p_secret text)
returns table (endpoint text, p256dh text, auth text, lang text, kind text, data jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
    v_today date := (now() at time zone 'Asia/Qatar')::date;
    v_tomorrow date := (now() at time zone 'Asia/Qatar')::date + 1;
    v_week date := date_trunc('week', (now() at time zone 'Asia/Qatar'))::date;
begin
    if p_secret is null or p_secret is distinct from (select value from private.app_settings where key = 'cron_secret') then
        raise exception 'Not allowed';
    end if;

    -- Athletes: workout scheduled for tomorrow (first one of the day, with its time).
    return query
    select s.endpoint, s.p256dh, s.auth, s.lang, 'workout'::text,
           jsonb_build_object(
               'day', (array_agg(coalesce(d.title, w.title, 'Workout') order by w.start_time nulls last))[1],
               'time', coalesce(to_char(min(w.start_time), 'HH24:MI'), ''))
    from public.scheduled_workouts w
    left join public.workout_days d on d.id = w.workout_day_id
    join public.push_subscriptions s on s.user_id = w.client_id
    where w.scheduled_date = v_tomorrow
      and not exists (select 1 from public.trainer_clients tc where tc.client_id = w.client_id and (tc.access_blocked or tc.paused))
    group by s.endpoint, s.p256dh, s.auth, s.lang;

    -- Athletes: on Saturday, weekly check-in still missing.
    if extract(isodow from v_today) = 6 then
        return query
        select s.endpoint, s.p256dh, s.auth, s.lang, 'checkin'::text, '{}'::jsonb
        from public.push_subscriptions s
        join public.profiles p on p.id = s.user_id and p.role <> 'trainer'
        where exists (select 1 from public.trainer_clients tc where tc.client_id = s.user_id and tc.status = 'active' and not tc.access_blocked and not tc.paused)
          and not exists (select 1 from public.weekly_checkins c where c.client_id = s.user_id and c.week_start = v_week);
    end if;

    -- Coaches: tomorrow's sessions, packages that need attention and tomorrow's birthdays.
    return query
    with stats as (
        select tc.trainer_id,
            (select count(*) from public.scheduled_workouts w
             where w.scheduled_date = v_tomorrow and w.client_id in
                (select client_id from public.trainer_clients x where x.trainer_id = tc.trainer_id and x.status = 'active' and not x.paused)) as sessions,
            (select count(*) from public.session_packages p
             where p.trainer_id = tc.trainer_id and p.status = 'active'
               and (p.total_sessions - p.used_before - (select count(*) from public.package_usage u where u.package_id = p.id) <= 2
                    or (p.expires_on is not null and p.expires_on <= v_today + 7))) as packages,
            0::bigint as pending,
            (select string_agg(split_part(coalesce(pr.full_name, ''), ' ', 1), ', ')
             from public.client_info ci
             join public.trainer_clients x on x.client_id = ci.client_id and x.trainer_id = tc.trainer_id and x.status = 'active'
             join public.profiles pr on pr.id = ci.client_id
             where ci.trainer_id = tc.trainer_id and ci.birth_date is not null
               and extract(month from ci.birth_date) = extract(month from v_tomorrow)
               and extract(day from ci.birth_date) = extract(day from v_tomorrow)) as birthdays
        from (select distinct trainer_id from public.trainer_clients) tc
    )
    select s.endpoint, s.p256dh, s.auth, s.lang, 'coach'::text,
           jsonb_build_object('sessions', st.sessions, 'packages', st.packages, 'pending', st.pending, 'birthdays', coalesce(st.birthdays, ''))
    from stats st
    join public.push_subscriptions s on s.user_id = st.trainer_id
    where st.sessions > 0 or st.packages > 0 or coalesce(st.birthdays, '') <> '';
end;
$$;
revoke all on function public.push_reminders_due(text) from public;
grant execute on function public.push_reminders_due(text) to anon, authenticated;

-- Check: the three tables are ready (should show 3).
select count(*) as habit_tables_ready from information_schema.tables
where table_schema = 'public' and table_name in ('habit_logs', 'habit_goals', 'report_messages');
