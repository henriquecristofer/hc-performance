-- 012: No invite code needed. Every new athlete account is linked to the coach automatically.
-- Safe to run more than once.

-- The coach new athletes join: the first coach account created.
create or replace function public.default_coach_id()
returns uuid language sql stable security definer set search_path = public as $$
    select id from public.profiles where role = 'trainer' order by created_at limit 1;
$$;
revoke all on function public.default_coach_id() from public, anon, authenticated;

-- New signup: create the athlete profile and link it to the coach.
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
        values (v_coach, new.id, 'active')
        on conflict (trainer_id, client_id) do nothing;
    end if;
    return new;
end;
$$;

-- Athletes who signed up before this change and never used an invite.
-- (A client the coach deactivated keeps their link and stays inactive.)
insert into public.trainer_clients (trainer_id, client_id, status)
select public.default_coach_id(), p.id, 'active'
from public.profiles p
where p.role = 'student'
  and public.default_coach_id() is not null
  and not exists (select 1 from public.trainer_clients tc where tc.client_id = p.id)
on conflict (trainer_id, client_id) do nothing;

-- Check: how many athletes are now linked to the coach.
select count(*) as linked_athletes
from public.trainer_clients
where trainer_id = public.default_coach_id() and status = 'active';
