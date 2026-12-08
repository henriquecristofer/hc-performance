-- 020: Package description + cancellation policy, session times, and session cancellation
-- (by the coach or by the client), counting late cancellations on the package.
-- Safe to run more than once.

-- 1) Package: description the client can read, and the cancellation policy.
alter table public.session_packages add column if not exists description text
    check (description is null or length(description) <= 2000);
alter table public.session_packages add column if not exists cancel_notice_hours int not null default 24
    check (cancel_notice_hours between 0 and 168);
-- How many on-time cancellations the package allows (null = no limit).
alter table public.session_packages add column if not exists free_cancellations int
    check (free_cancellations is null or free_cancellations between 0 and 500);

-- 2) Session time on the calendar (optional).
alter table public.scheduled_workouts add column if not exists start_time time;

-- 3) Cancellation details on the class log.
alter table public.class_logs add column if not exists package_id uuid references public.session_packages(id) on delete set null;
alter table public.class_logs add column if not exists session_time time;
alter table public.class_logs add column if not exists cancelled_at timestamptz;
alter table public.class_logs add column if not exists late boolean;
alter table public.class_logs add column if not exists cancelled_by uuid references public.profiles(id) on delete set null;


-- 4) Cancel a session. Called by the coach or by the client.
--    On time (>= notice hours before) and within the allowed number: not counted.
--    Late, or no cancellations left: counted on the package as a session given.
create or replace function public.cancel_session(p_client uuid, p_date date, p_time time, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_is_client boolean := v_uid = p_client;
    v_coach uuid;
    v_pkg public.session_packages%rowtype;
    v_start timestamptz;
    v_hours numeric;
    v_on_time boolean;
    v_free_used int := 0;
    v_reason text;
    v_counted boolean := false;
    v_usage uuid;
    v_old public.class_logs%rowtype;
    v_left int;
    v_name text;
begin
    if v_uid is null then raise exception 'Sign in again'; end if;
    if p_date is null then raise exception 'Choose the session date'; end if;

    if v_is_client then
        select trainer_id into v_coach from public.trainer_clients
        where client_id = p_client and status = 'active' order by created_at limit 1;
        if v_coach is null then raise exception 'You have no active coach'; end if;
    else
        if not public.is_trainer_of(p_client) then raise exception 'Client not found'; end if;
        v_coach := v_uid;
    end if;

    -- Session start in Qatar time. No time given: start of the day.
    v_start := ((p_date + coalesce(p_time, time '00:00')) at time zone 'Asia/Qatar');
    v_hours := round(extract(epoch from (v_start - now())) / 3600.0, 1);
    if v_is_client and v_hours < 0 then raise exception 'This session has already started. Talk to your coach.'; end if;

    -- The package this session belongs to: the oldest active one that started.
    select * into v_pkg from public.session_packages p
    where p.client_id = p_client and p.trainer_id = v_coach and p.status = 'active' and p.starts_on <= p_date
    order by (p.used_before + (select count(*) from public.package_usage u where u.package_id = p.id) < p.total_sessions) desc, p.created_at
    limit 1;

    -- Replace an earlier log of the same day (give its session back first).
    select * into v_old from public.class_logs where client_id = p_client and class_date = p_date;
    if found and v_old.usage_id is not null then
        delete from public.package_usage where id = v_old.usage_id;
    end if;

    v_on_time := v_hours >= coalesce(v_pkg.cancel_notice_hours, 24);
    if v_pkg.id is not null then
        select count(*) into v_free_used from public.class_logs
        where package_id = v_pkg.id and status = 'cancelled' and late = false and usage_id is null
          and class_date <> p_date;
    end if;

    if v_on_time and (v_pkg.id is null or v_pkg.free_cancellations is null or v_free_used < v_pkg.free_cancellations) then
        v_reason := 'on_time';
    elsif v_on_time then
        v_reason := 'limit';
    else
        v_reason := 'late';
    end if;

    if v_reason <> 'on_time' and v_pkg.id is not null
       and v_pkg.used_before + (select count(*) from public.package_usage u where u.package_id = v_pkg.id) < v_pkg.total_sessions then
        insert into public.package_usage (package_id, used_on, note)
        values (v_pkg.id, p_date, case when v_reason = 'late' then 'Late cancellation' else 'Cancellation (limit reached)' end)
        returning id into v_usage;
        v_counted := true;
    end if;

    insert into public.class_logs (trainer_id, client_id, class_date, status, note, usage_id, package_id,
                                   session_time, cancelled_at, late, cancelled_by)
    values (v_coach, p_client, p_date, 'cancelled', nullif(left(trim(coalesce(p_note, '')), 3000), ''), v_usage, v_pkg.id,
            p_time, now(), not v_on_time, v_uid)
    on conflict (client_id, class_date) do update set
        trainer_id = excluded.trainer_id, status = 'cancelled', note = coalesce(excluded.note, public.class_logs.note),
        usage_id = excluded.usage_id, package_id = excluded.package_id, session_time = excluded.session_time,
        cancelled_at = excluded.cancelled_at, late = excluded.late, cancelled_by = excluded.cancelled_by, updated_at = now();

    -- Take the session off the calendar.
    delete from public.scheduled_workouts where client_id = p_client and scheduled_date = p_date;

    if v_pkg.id is not null then
        v_left := greatest(0, v_pkg.total_sessions - v_pkg.used_before
                  - (select count(*) from public.package_usage u where u.package_id = v_pkg.id)::int);
    end if;
    select full_name into v_name from public.profiles where id = p_client;

    return jsonb_build_object(
        'reason', v_reason,
        'counted', v_counted,
        'notice_hours', coalesce(v_pkg.cancel_notice_hours, 24),
        'hours_before', v_hours,
        'has_package', v_pkg.id is not null,
        'package_name', v_pkg.name,
        'sessions_left', v_left,
        'expires_on', v_pkg.expires_on,
        'free_cancellations', v_pkg.free_cancellations,
        'free_left', case when v_pkg.free_cancellations is null then null
                          else greatest(0, v_pkg.free_cancellations - v_free_used - case when v_reason = 'on_time' then 1 else 0 end) end,
        'client_id', p_client,
        'client_name', v_name,
        'coach_id', v_coach,
        'by_client', v_is_client,
        'date', p_date,
        'time', to_char(p_time, 'HH24:MI')
    );
end;
$$;
revoke all on function public.cancel_session(uuid, date, time, text) from public, anon;
grant execute on function public.cancel_session(uuid, date, time, text) to authenticated;

-- 5) Client: their active packages (sessions left, expiry, description and policy).
create or replace function public.my_packages()
returns table (id uuid, name text, description text, total_sessions int, sessions_left int, starts_on date, expires_on date,
               price numeric, currency text, cancel_notice_hours int, free_cancellations int, free_used int)
language sql stable security definer set search_path = public as $$
    select p.id, p.name, p.description, p.total_sessions,
           greatest(0, p.total_sessions - p.used_before - (select count(*) from public.package_usage u where u.package_id = p.id)::int),
           p.starts_on, p.expires_on, p.price, p.currency, p.cancel_notice_hours, p.free_cancellations,
           (select count(*) from public.class_logs l where l.package_id = p.id and l.status = 'cancelled' and l.late = false and l.usage_id is null)::int
    from public.session_packages p
    where p.client_id = (select auth.uid()) and p.status = 'active'
      and exists (select 1 from public.trainer_clients tc where tc.trainer_id = p.trainer_id and tc.client_id = p.client_id and tc.status = 'active')
    order by p.created_at;
$$;
revoke all on function public.my_packages() from public, anon;
grant execute on function public.my_packages() to authenticated;

-- 6) Server only (checked with the cron secret): devices of one user, to send a notification.
create or replace function public.push_targets(p_secret text, p_user uuid)
returns table (endpoint text, p256dh text, auth text, lang text)
language plpgsql stable security definer set search_path = public as $$
begin
    if p_secret is null or p_secret is distinct from (select value from private.app_settings where key = 'cron_secret') then
        raise exception 'Not allowed';
    end if;
    return query select s.endpoint, s.p256dh, s.auth, s.lang from public.push_subscriptions s where s.user_id = p_user;
end;
$$;
revoke all on function public.push_targets(text, uuid) from public;
grant execute on function public.push_targets(text, uuid) to anon, authenticated;
