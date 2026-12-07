-- HC Performance 005: in-person clients without an account + coach-led workout logging.
-- Safe to run more than once. Existing users and data are NOT changed.
-- Run in Supabase > SQL Editor.

-- ===================================================================
-- 1) Allow client profiles that have no login ("managed" clients)
-- ===================================================================
-- Profiles were tied 1:1 to login accounts. Managed clients are created by the
-- coach and have no login, so the link to auth.users becomes optional.
do $$
declare v_constraint text;
begin
  select con.conname into v_constraint
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'public' and rel.relname = 'profiles'
    and con.contype = 'f' and con.confrelid = 'auth.users'::regclass;
  if v_constraint is not null then
    execute format('alter table public.profiles drop constraint %I', v_constraint);
  end if;
end $$;

alter table public.profiles add column if not exists is_managed boolean not null default false;
alter table public.profiles add column if not exists managed_by uuid references public.profiles(id);

-- Keep the old behaviour for real accounts: deleting a login deletes its profile.
create or replace function public.handle_deleted_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.profiles where id = old.id and not is_managed;
  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.handle_deleted_user();

-- Coach: create an in-person client without an account.
create or replace function public.create_managed_client(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := gen_random_uuid();
  v_name text := left(trim(coalesce(p_name, '')), 120);
begin
  if not public.is_trainer() then
    raise exception 'Only coach accounts can add clients';
  end if;
  if v_name = '' then
    raise exception 'Client name is required';
  end if;

  insert into public.profiles (id, full_name, role, is_managed, managed_by)
  values (v_id, v_name, 'student', true, auth.uid());

  insert into public.trainer_clients (trainer_id, client_id, status)
  values (auth.uid(), v_id, 'active');

  return v_id;
end;
$$;

-- Coach: rename an in-person client.
create or replace function public.rename_managed_client(p_client uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(trim(coalesce(p_name, '')), 120);
begin
  if v_name = '' then
    raise exception 'Client name is required';
  end if;
  update public.profiles set full_name = v_name
  where id = p_client and is_managed and managed_by = auth.uid();
  if not found then
    raise exception 'Client not found';
  end if;
end;
$$;

-- ===================================================================
-- 2) Coach-led sessions: the coach logs a workout for a client
-- ===================================================================
alter table public.workout_sessions add column if not exists logged_by uuid references public.profiles(id);

-- p_sets: [{"exercise_id": "...", "weight_kg": 80, "reps": 10, "set_number": 1}, ...]
create or replace function public.save_coached_workout(
  p_client uuid,
  p_day_id uuid,
  p_started_at timestamptz,
  p_sets jsonb,
  p_energy_before int default null,
  p_fatigue_after int default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session uuid;
  v_title text;
  v_set jsonb;
  v_weight numeric;
  v_reps int;
  v_exercise uuid;
begin
  if not public.is_trainer_of(p_client) then
    raise exception 'Client not found';
  end if;

  select d.title into v_title
  from public.workout_days d
  join public.programs p on p.id = d.program_id
  where d.id = p_day_id and p.client_id = p_client;
  if not found then
    raise exception 'Workout day does not belong to this client';
  end if;

  if p_sets is null or jsonb_typeof(p_sets) <> 'array' or jsonb_array_length(p_sets) = 0 then
    raise exception 'Complete at least one set';
  end if;
  if jsonb_array_length(p_sets) > 300 then
    raise exception 'Too many sets';
  end if;
  if p_energy_before is not null and p_energy_before not between 1 and 5 then
    raise exception 'Invalid energy level';
  end if;
  if p_fatigue_after is not null and p_fatigue_after not between 1 and 5 then
    raise exception 'Invalid fatigue level';
  end if;
  if p_started_at is null or p_started_at > now() + interval '5 minutes' or p_started_at < now() - interval '24 hours' then
    raise exception 'Invalid workout start time';
  end if;

  -- Saving twice (double tap, network retry) returns the session already saved.
  select id into v_session from public.workout_sessions
  where client_id = p_client and workout_day_id = p_day_id and started_at = p_started_at and completed_at is not null;
  if found then
    return v_session;
  end if;

  insert into public.workout_sessions (client_id, workout_day_id, name, started_at, completed_at, energy_before, fatigue_after, logged_by)
  values (p_client, p_day_id, v_title, p_started_at, now(), p_energy_before, p_fatigue_after, auth.uid())
  returning id into v_session;

  for v_set in select * from jsonb_array_elements(p_sets) loop
    v_exercise := (v_set->>'exercise_id')::uuid;
    v_weight := (v_set->>'weight_kg')::numeric;
    v_reps := (v_set->>'reps')::int;

    if not exists (select 1 from public.workout_exercises where workout_day_id = p_day_id and exercise_id = v_exercise) then
      raise exception 'Exercise is not part of this workout day';
    end if;
    if v_weight is null or v_weight < 0 or v_weight > 99999.99 or v_reps is null or v_reps not between 1 and 1000 then
      raise exception 'Invalid weight or reps';
    end if;

    insert into public.set_logs (session_id, exercise_id, weight_kg, reps, set_number)
    values (v_session, v_exercise, v_weight, v_reps, nullif(v_set->>'set_number', '')::int);
  end loop;

  return v_session;
end;
$$;

revoke all on function public.create_managed_client(text) from public, anon;
revoke all on function public.rename_managed_client(uuid, text) from public, anon;
revoke all on function public.save_coached_workout(uuid, uuid, timestamptz, jsonb, int, int) from public, anon;
grant execute on function public.create_managed_client(text) to authenticated;
grant execute on function public.rename_managed_client(uuid, text) to authenticated;
grant execute on function public.save_coached_workout(uuid, uuid, timestamptz, jsonb, int, int) to authenticated;
