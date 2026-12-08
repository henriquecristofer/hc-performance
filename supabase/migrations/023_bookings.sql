-- 023: The coach can book a session on the calendar without a workout program
-- (just the client, the date, the time and an optional title).
-- Safe to run more than once.

alter table public.scheduled_workouts alter column program_id drop not null;
alter table public.scheduled_workouts alter column workout_day_id drop not null;
alter table public.scheduled_workouts add column if not exists title text
    check (title is null or length(title) <= 120);

-- A row is either a workout of a program, or a simple booking (no program, no day).
alter table public.scheduled_workouts drop constraint if exists scheduled_workouts_program_or_booking;
alter table public.scheduled_workouts add constraint scheduled_workouts_program_or_booking
    check ((program_id is null) = (workout_day_id is null));

-- Writing: the program's coach (as before), or any coach of the client for a booking.
drop policy if exists schedule_write on public.scheduled_workouts;
create policy schedule_write on public.scheduled_workouts for all to authenticated
  using (
    public.is_trainer_of(client_id) and (
      program_id is null or exists (
        select 1 from public.programs p
        where p.id = program_id and p.client_id = scheduled_workouts.client_id and p.trainer_id = (select auth.uid())
      ))
  )
  with check (
    public.is_trainer_of(client_id) and (
      (program_id is null and workout_day_id is null) or exists (
        select 1 from public.programs p
        join public.workout_days d on d.program_id = p.id
        where p.id = program_id and d.id = workout_day_id
          and p.client_id = scheduled_workouts.client_id and p.trainer_id = (select auth.uid())
      ))
  );
