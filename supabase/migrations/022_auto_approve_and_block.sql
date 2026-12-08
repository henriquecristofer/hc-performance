-- 022: No approval needed for new athletes (they join their coach straight away),
-- and the coach can block a client's access (e.g. monthly fee not paid).
-- Safe to run more than once.

-- 1) Block flag on the coach-client link. The coach keeps seeing all the client's data.
alter table public.trainer_clients add column if not exists access_blocked boolean not null default false;
alter table public.trainer_clients add column if not exists blocked_at timestamptz;

-- 2) New athletes are active right away (coach link, or the administrator).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    v_coach uuid;
    v_wanted text := new.raw_user_meta_data->>'coach';
begin
    insert into public.profiles (id, full_name, role)
    values (
        new.id,
        left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
        'student'::public.user_role
    );

    -- Wants to be a coach: wait for the administrator. Not linked to any coach as an athlete.
    if new.raw_user_meta_data->>'requested_role' = 'coach' then
        insert into public.coach_requests (user_id) values (new.id) on conflict (user_id) do nothing;
        return new;
    end if;

    if v_wanted ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        select id into v_coach from public.profiles where id = v_wanted::uuid and role = 'trainer';
    end if;
    if v_coach is null then v_coach := public.default_coach_id(); end if;

    if v_coach is not null and v_coach <> new.id then
        insert into public.trainer_clients (trainer_id, client_id, status)
        values (v_coach, new.id, 'active')
        on conflict (trainer_id, client_id) do nothing;
    end if;
    return new;
end;
$$;

-- Athletes who were still waiting: approve them now.
update public.trainer_clients set status = 'active' where status = 'pending';

-- 3) Coach: block or unblock a client's access.
create or replace function public.set_client_access(p_client uuid, p_blocked boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
    update public.trainer_clients
    set access_blocked = coalesce(p_blocked, false),
        blocked_at = case when coalesce(p_blocked, false) then now() else null end
    where trainer_id = auth.uid() and client_id = p_client;
    if not found then raise exception 'Client not found'; end if;
end;
$$;
revoke all on function public.set_client_access(uuid, boolean) from public, anon;
grant execute on function public.set_client_access(uuid, boolean) to authenticated;

-- 4) Client: is my access blocked? (and my coach's name, for the message)
create or replace function public.my_access()
returns jsonb language sql stable security definer set search_path = public as $$
    select jsonb_build_object(
        'blocked', coalesce(bool_or(tc.access_blocked), false),
        'coach_name', min(p.full_name))
    from public.trainer_clients tc
    join public.profiles p on p.id = tc.trainer_id
    where tc.client_id = (select auth.uid()) and tc.status = 'active';
$$;
revoke all on function public.my_access() from public, anon;
grant execute on function public.my_access() to authenticated;

-- 5) Client info now also returns the access flag.
drop function if exists public.get_client_info(uuid);
create function public.get_client_info(p_client uuid)
returns table (full_name text, login_email text, member_since timestamptz, is_managed boolean,
               phone text, email text, birth_date date, emergency_contact text, health_notes text,
               access_blocked boolean, blocked_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
    if not public.is_trainer_of(p_client) then raise exception 'Client not found'; end if;
    return query
    select p.full_name, u.email::text, p.created_at, p.is_managed,
           ci.phone, ci.email, ci.birth_date, ci.emergency_contact, ci.health_notes,
           tc.access_blocked, tc.blocked_at
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.client_info ci on ci.client_id = p.id and ci.trainer_id = auth.uid()
    left join public.trainer_clients tc on tc.client_id = p.id and tc.trainer_id = auth.uid()
    where p.id = p_client;
end;
$$;
revoke all on function public.get_client_info(uuid) from public, anon;
grant execute on function public.get_client_info(uuid) to authenticated;

-- 6) Daily reminders: skip blocked clients.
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
      and not exists (select 1 from public.trainer_clients tc where tc.client_id = w.client_id and tc.access_blocked)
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
        where exists (select 1 from public.trainer_clients tc where tc.client_id = s.user_id and tc.status = 'active' and not tc.access_blocked)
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
