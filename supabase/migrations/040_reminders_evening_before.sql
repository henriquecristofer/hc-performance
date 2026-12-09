-- 040: Workout reminders go out the evening before (about 20:00 Qatar), with the session time.
--      The coach summary also counts tomorrow's sessions. Safe to run more than once.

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

    -- Coaches: tomorrow's sessions and packages that need attention.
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

-- Check: how many clients have a workout tomorrow (they get a reminder if notifications are on).
select count(distinct client_id) as clients_training_tomorrow
from public.scheduled_workouts
where scheduled_date = (now() at time zone 'Asia/Qatar')::date + 1;
