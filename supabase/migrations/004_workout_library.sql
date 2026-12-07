-- HC Performance 004: Workout Library (templates) + HC pre-built templates.
-- Safe to run more than once: re-running refreshes the HC pre-built templates.
-- Programs already created from a template are copies and are never changed.
-- Run in Supabase > SQL Editor.

-- ===================================================================
-- 1) Tables
-- ===================================================================
create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid references public.profiles(id) on delete cascade, -- null = HC pre-built template
  slug text unique,                                                  -- set only on HC pre-built templates
  name text not null check (length(name) between 1 and 120),
  goal text not null default 'General Fitness',
  level text not null default 'Intermediate' check (level in ('Beginner', 'Intermediate', 'Advanced')),
  days_per_week int check (days_per_week between 1 and 7),
  duration_weeks int check (duration_weeks between 1 and 52),
  description text check (length(description) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.template_days (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.workout_templates(id) on delete cascade,
  title text not null,
  position int not null default 0
);

create table if not exists public.template_exercises (
  id uuid primary key default gen_random_uuid(),
  template_day_id uuid not null references public.template_days(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  position int not null default 0,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '8-12',
  rest_seconds int default 90 check (rest_seconds >= 0),
  instructions text
);

create index if not exists template_days_template_idx on public.template_days (template_id);
create index if not exists template_exercises_day_idx on public.template_exercises (template_day_id);

-- ===================================================================
-- 2) Access rules: coaches read HC templates and their own; edit only their own.
-- ===================================================================
alter table public.workout_templates enable row level security;
alter table public.template_days enable row level security;
alter table public.template_exercises enable row level security;

drop policy if exists templates_read on public.workout_templates;
create policy templates_read on public.workout_templates for select to authenticated
  using ((trainer_id is null and public.is_trainer()) or trainer_id = (select auth.uid()));

drop policy if exists templates_insert on public.workout_templates;
create policy templates_insert on public.workout_templates for insert to authenticated
  with check (trainer_id = (select auth.uid()) and slug is null and public.is_trainer());

drop policy if exists templates_update on public.workout_templates;
create policy templates_update on public.workout_templates for update to authenticated
  using (trainer_id = (select auth.uid()))
  with check (trainer_id = (select auth.uid()) and slug is null);

drop policy if exists templates_delete on public.workout_templates;
create policy templates_delete on public.workout_templates for delete to authenticated
  using (trainer_id = (select auth.uid()));

drop policy if exists template_days_read on public.template_days;
create policy template_days_read on public.template_days for select to authenticated
  using (exists (select 1 from public.workout_templates t where t.id = template_id));

drop policy if exists template_days_write on public.template_days;
create policy template_days_write on public.template_days for all to authenticated
  using (exists (select 1 from public.workout_templates t where t.id = template_id and t.trainer_id = (select auth.uid())))
  with check (exists (select 1 from public.workout_templates t where t.id = template_id and t.trainer_id = (select auth.uid())));

drop policy if exists template_exercises_read on public.template_exercises;
create policy template_exercises_read on public.template_exercises for select to authenticated
  using (exists (select 1 from public.template_days d where d.id = template_day_id));

drop policy if exists template_exercises_write on public.template_exercises;
create policy template_exercises_write on public.template_exercises for all to authenticated
  using (exists (select 1 from public.template_days d join public.workout_templates t on t.id = d.template_id
                 where d.id = template_day_id and t.trainer_id = (select auth.uid())))
  with check (exists (select 1 from public.template_days d join public.workout_templates t on t.id = d.template_id
                      where d.id = template_day_id and t.trainer_id = (select auth.uid())));

-- ===================================================================
-- 3) Functions
-- ===================================================================

-- Copy a template into a new program for one of the coach's clients.
create or replace function public.apply_workout_template(p_template uuid, p_client uuid, p_name text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template public.workout_templates%rowtype;
  v_program uuid;
  v_day record;
  v_new_day uuid;
begin
  if not public.is_trainer_of(p_client) then
    raise exception 'Client not found';
  end if;

  select * into v_template from public.workout_templates
  where id = p_template and (trainer_id is null or trainer_id = auth.uid());
  if not found then
    raise exception 'Template not found';
  end if;

  insert into public.programs (trainer_id, client_id, name)
  values (auth.uid(), p_client, left(coalesce(nullif(trim(p_name), ''), v_template.name), 120))
  returning id into v_program;

  for v_day in select * from public.template_days where template_id = p_template order by position loop
    insert into public.workout_days (program_id, title, position)
    values (v_program, v_day.title, v_day.position)
    returning id into v_new_day;

    insert into public.workout_exercises (workout_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
    select v_new_day, exercise_id, position, sets, reps, rest_seconds, instructions
    from public.template_exercises where template_day_id = v_day.id;
  end loop;

  return v_program;
end;
$$;

-- Copy any readable template into the coach's own (editable) templates.
create or replace function public.duplicate_workout_template(p_template uuid, p_name text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template public.workout_templates%rowtype;
  v_new uuid;
  v_day record;
  v_new_day uuid;
begin
  if not public.is_trainer() then
    raise exception 'Only coach accounts can create templates';
  end if;

  select * into v_template from public.workout_templates
  where id = p_template and (trainer_id is null or trainer_id = auth.uid());
  if not found then
    raise exception 'Template not found';
  end if;

  insert into public.workout_templates (trainer_id, name, goal, level, days_per_week, duration_weeks, description)
  values (auth.uid(), left(coalesce(nullif(trim(p_name), ''), v_template.name || ' (copy)'), 120),
          v_template.goal, v_template.level, v_template.days_per_week, v_template.duration_weeks, v_template.description)
  returning id into v_new;

  for v_day in select * from public.template_days where template_id = p_template order by position loop
    insert into public.template_days (template_id, title, position)
    values (v_new, v_day.title, v_day.position)
    returning id into v_new_day;

    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
    select v_new_day, exercise_id, position, sets, reps, rest_seconds, instructions
    from public.template_exercises where template_day_id = v_day.id;
  end loop;

  return v_new;
end;
$$;

-- Save one of the coach's programs as a reusable template.
create or replace function public.save_program_as_template(p_program uuid, p_name text, p_goal text default 'General Fitness')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_program public.programs%rowtype;
  v_new uuid;
  v_day record;
  v_new_day uuid;
  v_days int;
begin
  select * into v_program from public.programs where id = p_program and trainer_id = auth.uid();
  if not found then
    raise exception 'Program not found';
  end if;

  select count(*) into v_days from public.workout_days where program_id = p_program;

  insert into public.workout_templates (trainer_id, name, goal, level, days_per_week)
  values (auth.uid(), left(coalesce(nullif(trim(p_name), ''), v_program.name), 120),
          coalesce(nullif(trim(p_goal), ''), 'General Fitness'), 'Intermediate', nullif(least(v_days, 7), 0))
  returning id into v_new;

  for v_day in select * from public.workout_days where program_id = p_program order by position loop
    insert into public.template_days (template_id, title, position)
    values (v_new, v_day.title, v_day.position)
    returning id into v_new_day;

    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
    select v_new_day, exercise_id, position, sets, reps, coalesce(rest_seconds, 90), instructions
    from public.workout_exercises where workout_day_id = v_day.id;
  end loop;

  return v_new;
end;
$$;

revoke all on function public.apply_workout_template(uuid, uuid, text) from public, anon;
revoke all on function public.duplicate_workout_template(uuid, text) from public, anon;
revoke all on function public.save_program_as_template(uuid, text, text) from public, anon;
grant execute on function public.apply_workout_template(uuid, uuid, text) to authenticated;
grant execute on function public.duplicate_workout_template(uuid, text) to authenticated;
grant execute on function public.save_program_as_template(uuid, text, text) to authenticated;

-- ===================================================================
-- 4) HC pre-built templates
--    Exercises are matched by name (ignoring upper/lower case) to the existing
--    library; missing ones are added as shared exercises.
-- ===================================================================
create or replace function pg_temp.ex(p_name text, p_group text, p_equipment text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from public.exercises
  where lower(trim(name)) = lower(trim(p_name))
  order by (trainer_id is null) desc, created_at
  limit 1;
  if v_id is null then
    insert into public.exercises (trainer_id, name, muscle_group, equipment)
    values (null, p_name, p_group, p_equipment)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

create or replace function pg_temp.tpl(p_slug text, p_name text, p_goal text, p_level text, p_days int, p_weeks int, p_description text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.workout_templates (trainer_id, slug, name, goal, level, days_per_week, duration_weeks, description)
  values (null, p_slug, p_name, p_goal, p_level, p_days, p_weeks, p_description)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function pg_temp.day(p_template uuid, p_title text, p_position int)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.template_days (template_id, title, position)
  values (p_template, p_title, p_position)
  returning id into v_id;
  return v_id;
end;
$$;

-- item(day, position, exercise name, muscle group, equipment, sets, reps, rest seconds, instructions)
create or replace function pg_temp.item(p_day uuid, p_position int, p_name text, p_group text, p_equipment text,
                                        p_sets int, p_reps text, p_rest int, p_instructions text default null)
returns void language plpgsql as $$
begin
  insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
  values (p_day, pg_temp.ex(p_name, p_group, p_equipment), p_position, p_sets, p_reps, p_rest, p_instructions);
end;
$$;

-- Refresh: remove previous versions of the HC pre-built templates only.
delete from public.workout_templates where trainer_id is null and slug like 'hc-%';

do $$
declare t uuid; d uuid;
begin
  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-ppl', 'Push Pull Legs', 'Hypertrophy', 'Intermediate', 3, 8,
    'Classic hypertrophy split. Run the 3 days once a week (3x) or twice a week (6x) for more volume. Add load when all sets reach the top of the rep range with good technique.');
  d := pg_temp.day(t, 'Push', 1);
  perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '6-8', 150);
  perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-10', 90);
  perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-10', 90);
  perform pg_temp.item(d, 4, 'Cable Lateral Raise', 'Shoulders', 'Cable', 3, '12-15', 60);
  perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60);
  perform pg_temp.item(d, 6, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 2, '12-15', 60);
  d := pg_temp.day(t, 'Pull', 2);
  perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '8-10', 90);
  perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 3, '6-8', 120);
  perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
  perform pg_temp.item(d, 4, 'Face Pull', 'Shoulders', 'Cable', 3, '12-15', 60);
  perform pg_temp.item(d, 5, 'Barbell Curl', 'Biceps', 'Barbell', 3, '8-10', 60);
  perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-12', 60);
  d := pg_temp.day(t, 'Legs', 3);
  perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '6-8', 150);
  perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-10', 120);
  perform pg_temp.item(d, 3, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
  perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
  perform pg_temp.item(d, 5, 'Leg Extension', 'Quadriceps', 'Machine', 2, '12-15', 60);
  perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 4, '10-15', 60);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-upper-lower', 'Upper / Lower', 'Hypertrophy', 'Intermediate', 4, 8,
    'Four days per week: one heavier strength-focused upper and lower day, one higher-rep hypertrophy upper and lower day. Example week: Mon Upper A, Tue Lower A, Thu Upper B, Fri Lower B.');
  d := pg_temp.day(t, 'Upper A - Strength', 1);
  perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '5', 180);
  perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 4, '6', 150);
  perform pg_temp.item(d, 3, 'Overhead Press', 'Shoulders', 'Barbell', 3, '6-8', 120);
  perform pg_temp.item(d, 4, 'Pull-Up', 'Back', 'Bodyweight', 3, '6-10', 90, 'Use assistance or add weight to stay in the rep range.');
  perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-12', 60);
  perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-12', 60);
  d := pg_temp.day(t, 'Lower A - Strength', 2);
  perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '5', 180);
  perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '6-8', 150);
  perform pg_temp.item(d, 3, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '10 each leg', 90);
  perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
  perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 3, '12-15', 60);
  perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '45 s', 60);
  d := pg_temp.day(t, 'Upper B - Hypertrophy', 3);
  perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 4, '8-10', 90);
  perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 4, '10-12', 90);
  perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
  perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60);
  perform pg_temp.item(d, 5, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 60);
  perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
  d := pg_temp.day(t, 'Lower B - Hypertrophy', 4);
  perform pg_temp.item(d, 1, 'Deadlift', 'Posterior Chain', 'Barbell', 3, '5', 180);
  perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
  perform pg_temp.item(d, 3, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '8-10 each leg', 90);
  perform pg_temp.item(d, 4, 'Leg Extension', 'Quadriceps', 'Machine', 3, '12-15', 60);
  perform pg_temp.item(d, 5, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '10-12', 90);
  perform pg_temp.item(d, 6, 'Seated Calf Raise', 'Calves', 'Machine', 3, '15', 60);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-full-body-beginner', 'Full Body - Beginner', 'General Fitness', 'Beginner', 3, 8,
    'Three full-body sessions per week on non-consecutive days (e.g. Mon, Wed, Fri). Focus on technique; finish each set with 2-3 reps in reserve.');
  d := pg_temp.day(t, 'Full Body A', 1);
  perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10', 90);
  perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '10', 90);
  perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '10', 90);
  perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '10', 90);
  perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 3, '30 s', 60);
  d := pg_temp.day(t, 'Full Body B', 2);
  perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '12', 90);
  perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '12', 90);
  perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10', 90);
  perform pg_temp.item(d, 4, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '12', 60);
  perform pg_temp.item(d, 5, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 60);
  d := pg_temp.day(t, 'Full Body C', 3);
  perform pg_temp.item(d, 1, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '10 each leg', 90);
  perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 3, '8-12', 60, 'Elevate the hands on a bench if needed.');
  perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each arm', 60);
  perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '12', 60);
  perform pg_temp.item(d, 5, 'Farmer''s Carry', 'Full Body', 'Dumbbell', 3, '30 m', 60);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-strength', 'Strength Foundations', 'Strength', 'Intermediate', 3, 12,
    'Linear strength program built on the main barbell lifts. Add 2.5 kg (upper body) or 5 kg (lower body) when all sets are completed with good technique.');
  d := pg_temp.day(t, 'Day A', 1);
  perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 5, '5', 180);
  perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 5, '5', 180);
  perform pg_temp.item(d, 3, 'Barbell Row', 'Back', 'Barbell', 5, '5', 150);
  perform pg_temp.item(d, 4, 'Plank', 'Core', 'Bodyweight', 3, '45 s', 60);
  d := pg_temp.day(t, 'Day B', 2);
  perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 5, '5', 180);
  perform pg_temp.item(d, 2, 'Overhead Press', 'Shoulders', 'Barbell', 5, '5', 150);
  perform pg_temp.item(d, 3, 'Deadlift', 'Posterior Chain', 'Barbell', 3, '5', 180);
  perform pg_temp.item(d, 4, 'Pull-Up', 'Back', 'Bodyweight', 3, '6-8', 120);
  d := pg_temp.day(t, 'Day C', 3);
  perform pg_temp.item(d, 1, 'Front Squat', 'Legs', 'Barbell', 3, '5', 180);
  perform pg_temp.item(d, 2, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 3, '6', 150);
  perform pg_temp.item(d, 3, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '6', 150);
  perform pg_temp.item(d, 4, 'Chin-Up', 'Back', 'Bodyweight', 3, '6-8', 120);
  perform pg_temp.item(d, 5, 'Farmer''s Carry', 'Full Body', 'Dumbbell', 3, '40 m', 90);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-fat-loss', 'Fat Loss Circuits', 'Fat Loss', 'Beginner', 3, 6,
    'Metabolic circuits. Perform the exercises back to back with short rest; rest 90 s after the last exercise and repeat for the number of rounds (sets).');
  d := pg_temp.day(t, 'Circuit 1 - Full Body', 1);
  perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '12', 20);
  perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 3, '10', 20);
  perform pg_temp.item(d, 3, 'Kettlebell Swing', 'Posterior Chain', 'Kettlebell', 3, '15', 20);
  perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '12 each arm', 20);
  perform pg_temp.item(d, 5, 'Mountain Climber', 'Core', 'Bodyweight', 3, '30 s', 90);
  d := pg_temp.day(t, 'Circuit 2 - Lower & Core', 2);
  perform pg_temp.item(d, 1, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '10 each leg', 20);
  perform pg_temp.item(d, 2, 'Dumbbell Thruster', 'Full Body', 'Dumbbell', 3, '12', 20);
  perform pg_temp.item(d, 3, 'Inverted Row', 'Back', 'Bodyweight', 3, '10', 20);
  perform pg_temp.item(d, 4, 'Jump Rope', 'Conditioning', 'Jump Rope', 3, '60 s', 20);
  perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 3, '40 s', 90);
  d := pg_temp.day(t, 'Conditioning Intervals', 3);
  perform pg_temp.item(d, 1, 'Rowing Machine', 'Conditioning', 'Rower', 6, '250 m', 60, 'Hard effort (RPE 8/10).');
  perform pg_temp.item(d, 2, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 3, '10 each leg', 45);
  perform pg_temp.item(d, 3, 'Burpee', 'Conditioning', 'Bodyweight', 3, '10', 45);
  perform pg_temp.item(d, 4, 'Assault Bike Sprint', 'Conditioning', 'Bike', 8, '20 s', 40, 'All-out effort, easy pedaling during rest.');

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-hyrox', 'HYROX Prep', 'HYROX', 'Intermediate', 3, 10,
    'Race preparation: one strength + stations day, one running engine day and one race simulation. Add 1-2 easy runs per week if the athlete is ready.');
  d := pg_temp.day(t, 'Strength & Stations', 1);
  perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '6', 150);
  perform pg_temp.item(d, 2, 'Sled Push', 'Full Body', 'Sled', 4, '25 m', 120, 'Race weight or heavier.');
  perform pg_temp.item(d, 3, 'Sled Pull', 'Full Body', 'Sled', 4, '25 m', 120);
  perform pg_temp.item(d, 4, 'Farmer''s Carry', 'Full Body', 'Kettlebell', 4, '50 m', 90);
  perform pg_temp.item(d, 5, 'Wall Ball', 'Full Body', 'Medicine Ball', 3, '20', 90);
  d := pg_temp.day(t, 'Engine - Run & Erg', 2);
  perform pg_temp.item(d, 1, 'Run Intervals', 'Conditioning', 'Running', 6, '1 km', 90, 'Goal race pace.');
  perform pg_temp.item(d, 2, 'SkiErg', 'Conditioning', 'SkiErg', 3, '500 m', 90);
  perform pg_temp.item(d, 3, 'Rowing Machine', 'Conditioning', 'Rower', 3, '500 m', 90);
  d := pg_temp.day(t, 'Race Simulation', 3);
  perform pg_temp.item(d, 1, 'Run Intervals', 'Conditioning', 'Running', 4, '1 km', 0, 'One round = 1 km run followed by the stations below. Minimal rest.');
  perform pg_temp.item(d, 2, 'Burpee Broad Jump', 'Conditioning', 'Bodyweight', 4, '20 m', 0);
  perform pg_temp.item(d, 3, 'Sandbag Lunge', 'Legs', 'Sandbag', 4, '25 m', 0);
  perform pg_temp.item(d, 4, 'Wall Ball', 'Full Body', 'Medicine Ball', 4, '25', 120);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-run-5k', 'Running - 5K Beginner', 'Running', 'Beginner', 3, 8,
    'Build up to running 5 km. Easy runs at conversational pace (RPE 4-5/10). Add about 5 minutes to the long run each week. Log the minutes or repetitions with weight 0.');
  d := pg_temp.day(t, 'Easy Run', 1);
  perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '25-30 min', 0, 'Conversational pace. Walk breaks are fine.');
  perform pg_temp.item(d, 2, 'Glute Bridge', 'Glutes', 'Bodyweight', 2, '15', 45);
  d := pg_temp.day(t, 'Intervals', 2);
  perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0);
  perform pg_temp.item(d, 2, 'Run Intervals', 'Conditioning', 'Running', 6, '400 m', 90, 'Hard but controlled (RPE 7-8/10). Walk or jog during rest.');
  perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '10 min', 0);
  d := pg_temp.day(t, 'Long Run', 3);
  perform pg_temp.item(d, 1, 'Long Run', 'Conditioning', 'Running', 1, '35-45 min', 0, 'Easy pace throughout.');
  perform pg_temp.item(d, 2, 'Single-Leg Calf Raise', 'Calves', 'Bodyweight', 3, '12 each leg', 45);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-run-10k', 'Running - 10K Intermediate', 'Running', 'Intermediate', 4, 10,
    'For runners who already run 5 km comfortably. One tempo, one interval, one long run, one strength session for runners.');
  d := pg_temp.day(t, 'Tempo Run', 1);
  perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0);
  perform pg_temp.item(d, 2, 'Tempo Run', 'Conditioning', 'Running', 1, '20-25 min', 0, 'Comfortably hard (RPE 7/10).');
  perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '10 min', 0);
  d := pg_temp.day(t, 'Intervals', 2);
  perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0);
  perform pg_temp.item(d, 2, 'Run Intervals', 'Conditioning', 'Running', 5, '1 km', 120, 'Slightly faster than 10K goal pace.');
  perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '10 min', 0);
  d := pg_temp.day(t, 'Long Run', 3);
  perform pg_temp.item(d, 1, 'Long Run', 'Conditioning', 'Running', 1, '60-75 min', 0, 'Easy pace (RPE 4-5/10).');
  d := pg_temp.day(t, 'Runner Strength', 4);
  perform pg_temp.item(d, 1, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '8 each leg', 90);
  perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8', 90);
  perform pg_temp.item(d, 3, 'Single-Leg Calf Raise', 'Calves', 'Bodyweight', 3, '12 each leg', 60);
  perform pg_temp.item(d, 4, 'Side Plank', 'Core', 'Bodyweight', 3, '30 s each side', 45);
  perform pg_temp.item(d, 5, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 45);

  -- -----------------------------------------------------------------
  t := pg_temp.tpl('hc-travel', 'Travel - No Equipment', 'Travel', 'Beginner', 3, null,
    'Hotel room or outdoor workouts with no equipment. Use when the athlete is travelling to keep the training routine.');
  d := pg_temp.day(t, 'Travel A - Strength', 1);
  perform pg_temp.item(d, 1, 'Bodyweight Squat', 'Legs', 'Bodyweight', 4, '20', 60);
  perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 4, '12', 60);
  perform pg_temp.item(d, 3, 'Reverse Lunge', 'Legs', 'Bodyweight', 3, '12 each leg', 60);
  perform pg_temp.item(d, 4, 'Pike Push-Up', 'Shoulders', 'Bodyweight', 3, '8', 60);
  perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 3, '45 s', 45);
  d := pg_temp.day(t, 'Travel B - Strength', 2);
  perform pg_temp.item(d, 1, 'Split Squat', 'Legs', 'Bodyweight', 3, '12 each leg', 60);
  perform pg_temp.item(d, 2, 'Backpack Row', 'Back', 'Bodyweight', 4, '12', 60, 'Fill a backpack with books or water bottles.');
  perform pg_temp.item(d, 3, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 45);
  perform pg_temp.item(d, 4, 'Diamond Push-Up', 'Triceps', 'Bodyweight', 3, '10', 60);
  perform pg_temp.item(d, 5, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 45);
  d := pg_temp.day(t, 'Travel C - HIIT', 3);
  perform pg_temp.item(d, 1, 'Burpee', 'Conditioning', 'Bodyweight', 5, '10', 30);
  perform pg_temp.item(d, 2, 'Jump Squat', 'Legs', 'Bodyweight', 5, '12', 30);
  perform pg_temp.item(d, 3, 'Mountain Climber', 'Core', 'Bodyweight', 5, '30 s', 30);
  perform pg_temp.item(d, 4, 'High Knees', 'Conditioning', 'Bodyweight', 5, '30 s', 60);
end $$;
