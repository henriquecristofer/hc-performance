-- HC Performance 002: secure signup + performance indexes.
-- Safe to run more than once. Run in Supabase > SQL Editor.
-- Existing users and data are NOT changed.

-- 1) SECURITY: new signups are always athletes ('student').
--    Previously anyone could request the 'trainer' role at signup by sending
--    requested_role=trainer, which would give them coach access.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
    'student'::public.user_role
  );
  return new;
end;
$$;

-- To make someone a coach, the administrator runs (replace the email):
--   update public.profiles set role = 'trainer'
--   where id = (select id from auth.users where email = 'coach@example.com');

-- 2) Columns used by Workout Intelligence V5 (no-op if they already exist).
alter table public.set_logs add column if not exists set_number int;
alter table public.workout_sessions add column if not exists energy_before int;
alter table public.workout_sessions add column if not exists fatigue_after int;

-- 3) Indexes for history, analytics and Coach Intelligence queries.
create index if not exists workout_sessions_client_completed_idx
  on public.workout_sessions (client_id, completed_at desc);
create index if not exists set_logs_session_idx
  on public.set_logs (session_id);
create index if not exists set_logs_exercise_idx
  on public.set_logs (exercise_id);
create index if not exists trainer_clients_client_idx
  on public.trainer_clients (client_id);
create index if not exists programs_client_idx
  on public.programs (client_id);

-- 4) Keep a copy of the save function in the project.
--    save_completed_workout was created directly in Supabase and is not in
--    this folder. Run the query below, copy the result and save it as
--    supabase/migrations/003_save_completed_workout.sql:
--   select pg_get_functiondef('public.save_completed_workout'::regproc);
