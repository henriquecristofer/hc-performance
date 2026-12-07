-- 011: Push reminders (phone notifications).
-- Safe to run more than once. At the end it shows the CRON_SECRET to copy into Vercel.

-- Private settings, never reachable from the app's API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_settings (
    key text primary key,
    value text not null
);
insert into private.app_settings (key, value)
values ('cron_secret', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- One row per device that allowed notifications.
create table if not exists public.push_subscriptions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    endpoint text not null unique check (length(endpoint) <= 1000),
    p256dh text not null check (length(p256dh) <= 200),
    auth text not null check (length(auth) <= 100),
    lang text not null default 'en' check (lang in ('en', 'pt', 'ar')),
    created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions
    for select to authenticated using (user_id = (select auth.uid()));

-- Save this device for the signed-in user (a shared phone moves to the new user).
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
returns void language plpgsql security definer set search_path = public as $$
begin
    if auth.uid() is null then raise exception 'Sign in again.'; end if;
    if p_endpoint is null or p_endpoint !~ '^https://' then raise exception 'Invalid subscription'; end if;
    delete from public.push_subscriptions where endpoint = p_endpoint;
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, lang)
    values (auth.uid(), p_endpoint, p_p256dh, p_auth,
            case when p_lang in ('en', 'pt', 'ar') then p_lang else 'en' end);
end;
$$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = public as $$
    delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
revoke all on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- Daily list of reminders to send. Called by the server's daily job with the secret.
-- Dates use Qatar time.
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

    -- Coaches: today's sessions and packages that need attention.
    return query
    with stats as (
        select tc.trainer_id,
            (select count(*) from public.scheduled_workouts w
             where w.scheduled_date = v_today and w.client_id in
                (select client_id from public.trainer_clients x where x.trainer_id = tc.trainer_id and x.status = 'active')) as sessions,
            (select count(*) from public.session_packages p
             where p.trainer_id = tc.trainer_id and p.status = 'active'
               and (p.total_sessions - p.used_before - (select count(*) from public.package_usage u where u.package_id = p.id) <= 2
                    or (p.expires_on is not null and p.expires_on <= v_today + 7))) as packages
        from (select distinct trainer_id from public.trainer_clients where status = 'active') tc
    )
    select s.endpoint, s.p256dh, s.auth, s.lang, 'coach'::text,
           jsonb_build_object('sessions', st.sessions, 'packages', st.packages)
    from stats st
    join public.push_subscriptions s on s.user_id = st.trainer_id
    where st.sessions > 0 or st.packages > 0;
end;
$$;

-- Remove devices that no longer accept notifications.
create or replace function public.push_remove_endpoints(p_secret text, p_endpoints text[])
returns void language plpgsql security definer set search_path = public as $$
begin
    if p_secret is null or p_secret is distinct from (select value from private.app_settings where key = 'cron_secret') then
        raise exception 'Not allowed';
    end if;
    delete from public.push_subscriptions where endpoint = any(p_endpoints);
end;
$$;

revoke all on function public.push_reminders_due(text) from public;
revoke all on function public.push_remove_endpoints(text, text[]) from public;
grant execute on function public.push_reminders_due(text) to anon, authenticated;
grant execute on function public.push_remove_endpoints(text, text[]) to anon, authenticated;

-- Copy this value into Vercel as CRON_SECRET.
select value as cron_secret from private.app_settings where key = 'cron_secret';
