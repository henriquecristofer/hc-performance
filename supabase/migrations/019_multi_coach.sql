-- 019: Other coaches can use the app.
--  * A coach signs up with "I'm a coach". The account waits for the administrator (the first coach) to approve it.
--  * Each coach has a personal sign-up link (/login?coach=<id>): athletes who use it join that coach (pending approval).
--  * Athletes who sign up without a coach link still join the administrator.
-- Safe to run more than once.

create table if not exists public.coach_requests (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
    created_at timestamptz not null default now(),
    decided_at timestamptz
);
alter table public.coach_requests enable row level security;
drop policy if exists coach_requests_own on public.coach_requests;
create policy coach_requests_own on public.coach_requests
    for select to authenticated using (user_id = (select auth.uid()));

-- The administrator: the first coach account (Henrique).
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
    select (select auth.uid()) is not null and (select auth.uid()) = public.default_coach_id();
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- New signup.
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

    -- Athlete: the coach from the sign-up link, otherwise the administrator.
    if v_wanted ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        select id into v_coach from public.profiles where id = v_wanted::uuid and role = 'trainer';
    end if;
    if v_coach is null then v_coach := public.default_coach_id(); end if;

    if v_coach is not null and v_coach <> new.id then
        insert into public.trainer_clients (trainer_id, client_id, status)
        values (v_coach, new.id, 'pending')
        on conflict (trainer_id, client_id) do nothing;
    end if;
    return new;
end;
$$;

-- Login page: show the coach's name for a sign-up link (only the name of a coach, nothing else).
create or replace function public.coach_public_name(p_coach uuid)
returns text language sql stable security definer set search_path = public as $$
    select full_name from public.profiles where id = p_coach and role = 'trainer';
$$;
revoke all on function public.coach_public_name(uuid) from public;
grant execute on function public.coach_public_name(uuid) to anon, authenticated;

-- Administrator: coaches waiting for approval.
create or replace function public.admin_coach_requests()
returns table (user_id uuid, full_name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
    if not public.is_admin() then raise exception 'Not allowed'; end if;
    return query
    select r.user_id, p.full_name, u.email::text, r.created_at
    from public.coach_requests r
    join public.profiles p on p.id = r.user_id
    left join auth.users u on u.id = r.user_id
    where r.status = 'pending'
    order by r.created_at desc;
end;
$$;

-- Administrator: all coaches with their number of active athletes.
create or replace function public.admin_coaches()
returns table (coach_id uuid, full_name text, email text, clients bigint, since timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
    if not public.is_admin() then raise exception 'Not allowed'; end if;
    return query
    select p.id, p.full_name, u.email::text,
           (select count(*) from public.trainer_clients tc where tc.trainer_id = p.id and tc.status = 'active'),
           p.created_at
    from public.profiles p
    left join auth.users u on u.id = p.id
    where p.role = 'trainer'
    order by p.created_at;
end;
$$;

-- Administrator: approve or decline a coach.
create or replace function public.decide_coach_request(p_user uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not public.is_admin() then raise exception 'Not allowed'; end if;
    if not exists (select 1 from public.coach_requests where user_id = p_user) then raise exception 'Request not found'; end if;

    update public.coach_requests
    set status = case when p_approve then 'approved' else 'declined' end, decided_at = now()
    where user_id = p_user;

    if p_approve then
        update public.profiles set role = 'trainer' where id = p_user;
        delete from public.trainer_clients where client_id = p_user;  -- a coach is not anyone's athlete
    end if;
end;
$$;

revoke all on function public.admin_coach_requests() from public, anon;
revoke all on function public.admin_coaches() from public, anon;
revoke all on function public.decide_coach_request(uuid, boolean) from public, anon;
grant execute on function public.admin_coach_requests() to authenticated;
grant execute on function public.admin_coaches() to authenticated;
grant execute on function public.decide_coach_request(uuid, boolean) to authenticated;
