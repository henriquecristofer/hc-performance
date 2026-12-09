-- 035: Pause a client (holiday, travel, break). While paused the client is hidden from
-- "Training today", WhatsApp reminders and the coach's alerts, and gets no workout/check-in reminders.
-- Safe to run more than once.

alter table public.trainer_clients add column if not exists paused boolean not null default false;
alter table public.trainer_clients add column if not exists paused_at timestamptz;

create or replace function public.set_client_paused(p_client uuid, p_paused boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
    update public.trainer_clients
    set paused = coalesce(p_paused, false),
        paused_at = case when coalesce(p_paused, false) then now() else null end
    where trainer_id = auth.uid() and client_id = p_client;
    if not found then raise exception 'Client not found'; end if;
end;
$$;
revoke all on function public.set_client_paused(uuid, boolean) from public, anon;
grant execute on function public.set_client_paused(uuid, boolean) to authenticated;

-- Daily reminders: skip blocked and paused clients.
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
      and not exists (select 1 from public.trainer_clients tc where tc.client_id = w.client_id and (tc.access_blocked or tc.paused))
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
        where exists (select 1 from public.trainer_clients tc where tc.client_id = s.user_id and tc.status = 'active' and not tc.access_blocked and not tc.paused)
          and not exists (select 1 from public.weekly_checkins c where c.client_id = s.user_id and c.week_start = v_week);
    end if;

    -- Coaches: today's sessions and packages that need attention.
    return query
    with stats as (
        select tc.trainer_id,
            (select count(*) from public.scheduled_workouts w
             where w.scheduled_date = v_today and w.client_id in
                (select client_id from public.trainer_clients x where x.trainer_id = tc.trainer_id and x.status = 'active' and not x.paused)) as sessions,
            (select count(*) from public.session_packages p
             where p.trainer_id = tc.trainer_id and p.status = 'active'
               and (p.total_sessions - p.used_before - (select count(*) from public.package_usage u where u.package_id = p.id) <= 2
                    or (p.expires_on is not null and p.expires_on <= v_today + 7))) as packages,
            0::bigint as pending
        from (select distinct trainer_id from public.trainer_clients) tc
    )
    select s.endpoint, s.p256dh, s.auth, s.lang, 'coach'::text,
           jsonb_build_object('sessions', st.sessions, 'packages', st.packages, 'pending', st.pending)
    from stats st
    join public.push_subscriptions s on s.user_id = st.trainer_id
    where st.sessions > 0 or st.packages > 0;
end;
$$;
revoke all on function public.push_reminders_due(text) from public;
grant execute on function public.push_reminders_due(text) to anon, authenticated;

-- Check: should show 0 (nobody paused yet).
select count(*) as paused_clients from public.trainer_clients where paused;
