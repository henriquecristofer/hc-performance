-- 014: Client level + training days, level-adjusted programs, and more HC templates
-- (HIIT, HYROX, hypertrophy, endurance, fat loss, strength, mobility...).
-- Safe to run more than once: the extra HC templates (slug 'hc2-...') are refreshed.

-- ===========================================================================
-- 1) Client training profile (set by the coach)
-- ===========================================================================
alter table public.trainer_clients add column if not exists level text
    check (level is null or level in ('Beginner', 'Intermediate', 'Advanced'));
alter table public.trainer_clients add column if not exists days_per_week int
    check (days_per_week is null or days_per_week between 1 and 7);

create or replace function public.set_client_training(p_client uuid, p_level text, p_days int)
returns void language plpgsql security definer set search_path = public as $$
begin
    if p_level is not null and p_level not in ('Beginner', 'Intermediate', 'Advanced') then
        raise exception 'Invalid level';
    end if;
    if p_days is not null and p_days not between 1 and 7 then
        raise exception 'Choose between 1 and 7 days';
    end if;
    update public.trainer_clients
    set level = p_level, days_per_week = p_days
    where trainer_id = auth.uid() and client_id = p_client and status = 'active';
    if not found then raise exception 'Client not found'; end if;
end;
$$;
revoke all on function public.set_client_training(uuid, text, int) from public, anon;
grant execute on function public.set_client_training(uuid, text, int) to authenticated;

-- ===========================================================================
-- 2) Easier / harder exercise variations used when adjusting a program to a level
-- ===========================================================================
create table if not exists public.exercise_variations (
    from_exercise uuid not null references public.exercises(id) on delete cascade,
    to_exercise uuid not null references public.exercises(id) on delete cascade,
    level text not null check (level in ('Beginner', 'Advanced')),
    primary key (from_exercise, level)
);
alter table public.exercise_variations enable row level security;
drop policy if exists exercise_variations_read on public.exercise_variations;
create policy exercise_variations_read on public.exercise_variations for select to authenticated using (true);

-- Reps for a level: beginners use lighter loads with more reps, everyone else keeps the plan.
create or replace function public.level_reps(p_reps text, p_level text)
returns text language plpgsql immutable as $$
declare v_max int;
begin
    if p_level = 'Beginner' and p_reps ~ '^\d+(-\d+)?$' then
        v_max := (regexp_match(p_reps, '(\d+)$'))[1]::int;
        if v_max <= 6 then return '8-10'; end if;
        if v_max <= 8 then return '10-12'; end if;
    end if;
    return p_reps;
end;
$$;

-- ===========================================================================
-- 3) Apply a template adjusted to the client's level
--    Beginner: easier exercise variations, 1 set less (3+ sets), more reps, +30 s rest.
--    Advanced: harder variations, +1 set on the first two exercises of each day.
--    Intermediate: the template as written.
--    Cardio/conditioning items (time or distance) are never changed.
-- ===========================================================================
drop function if exists public.apply_workout_template(uuid, uuid, text);

create or replace function public.apply_workout_template(p_template uuid, p_client uuid, p_name text default null, p_level text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    v_template public.workout_templates%rowtype;
    v_level text;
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

    v_level := coalesce(p_level,
        (select level from public.trainer_clients where trainer_id = auth.uid() and client_id = p_client),
        'Intermediate');
    if v_level not in ('Beginner', 'Intermediate', 'Advanced') then
        raise exception 'Invalid level';
    end if;

    insert into public.programs (trainer_id, client_id, name)
    values (auth.uid(), p_client, left(coalesce(nullif(trim(p_name), ''), v_template.name), 120))
    returning id into v_program;

    for v_day in select * from public.template_days where template_id = p_template order by position loop
        insert into public.workout_days (program_id, title, position)
        values (v_program, v_day.title, v_day.position)
        returning id into v_new_day;

        insert into public.workout_exercises (workout_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
        select v_new_day,
            coalesce(case when v_level <> 'Intermediate' then v.to_exercise end, te.exercise_id),
            te.position,
            case
                when not adjustable then te.sets
                when v_level = 'Beginner' and te.sets >= 3 then te.sets - 1
                when v_level = 'Advanced' and te.position <= 2 and te.sets between 3 and 5 then te.sets + 1
                else te.sets
            end,
            case when adjustable then public.level_reps(te.reps, v_level) else te.reps end,
            case when adjustable and v_level = 'Beginner' and te.rest_seconds >= 60 then te.rest_seconds + 30 else te.rest_seconds end,
            te.instructions
        from (
            select t.*, (t.reps ~ '^\d+(-\d+)?$' and coalesce(e.muscle_group, '') <> 'Conditioning') as adjustable
            from public.template_exercises t
            join public.exercises e on e.id = t.exercise_id
            where t.template_day_id = v_day.id
        ) te
        left join public.exercise_variations v on v.from_exercise = te.exercise_id and v.level = v_level;
    end loop;

    return v_program;
end;
$$;

revoke all on function public.apply_workout_template(uuid, uuid, text, text) from public, anon;
grant execute on function public.apply_workout_template(uuid, uuid, text, text) to authenticated;

-- ===========================================================================
-- 4) Helpers (temporary, for this script only)
-- ===========================================================================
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

create or replace function pg_temp.item(p_day uuid, p_position int, p_name text, p_group text, p_equipment text,
                                        p_sets int, p_reps text, p_rest int, p_instructions text default null)
returns void language plpgsql as $$
begin
    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
    values (p_day, pg_temp.ex(p_name, p_group, p_equipment), p_position, p_sets, p_reps, p_rest, p_instructions);
end;
$$;

-- var(from, from group, from equipment, to, to group, to equipment, level)
create or replace function pg_temp.var(p_from text, p_fg text, p_fe text, p_to text, p_tg text, p_te text, p_level text)
returns void language plpgsql as $$
begin
    insert into public.exercise_variations (from_exercise, to_exercise, level)
    values (pg_temp.ex(p_from, p_fg, p_fe), pg_temp.ex(p_to, p_tg, p_te), p_level)
    on conflict (from_exercise, level) do update set to_exercise = excluded.to_exercise;
end;
$$;

-- ===========================================================================
-- 5) Variations
-- ===========================================================================
-- Easier (Beginner)
select pg_temp.var('Back Squat', 'Legs', 'Barbell', 'Goblet Squat', 'Legs', 'Dumbbell', 'Beginner');
select pg_temp.var('Front Squat', 'Legs', 'Barbell', 'Goblet Squat', 'Legs', 'Dumbbell', 'Beginner');
select pg_temp.var('Barbell Bench Press', 'Chest', 'Barbell', 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 'Beginner');
select pg_temp.var('Barbell Row', 'Back', 'Barbell', 'Seated Cable Row', 'Back', 'Cable', 'Beginner');
select pg_temp.var('Pull-Up', 'Back', 'Bodyweight', 'Lat Pulldown', 'Back', 'Cable', 'Beginner');
select pg_temp.var('Chin-Up', 'Back', 'Bodyweight', 'Lat Pulldown', 'Back', 'Cable', 'Beginner');
select pg_temp.var('Deadlift', 'Posterior Chain', 'Barbell', 'Kettlebell Deadlift', 'Posterior Chain', 'Kettlebell', 'Beginner');
select pg_temp.var('Romanian Deadlift', 'Hamstrings', 'Barbell', 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 'Beginner');
select pg_temp.var('Overhead Press', 'Shoulders', 'Barbell', 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 'Beginner');
select pg_temp.var('Barbell Hip Thrust', 'Glutes', 'Barbell', 'Glute Bridge', 'Glutes', 'Bodyweight', 'Beginner');
select pg_temp.var('Bulgarian Split Squat', 'Legs', 'Dumbbell', 'Split Squat', 'Legs', 'Bodyweight', 'Beginner');
select pg_temp.var('Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 'Reverse Lunge', 'Legs', 'Bodyweight', 'Beginner');
select pg_temp.var('Push-Up', 'Chest', 'Bodyweight', 'Incline Push-Up', 'Chest', 'Bodyweight', 'Beginner');
select pg_temp.var('Diamond Push-Up', 'Triceps', 'Bodyweight', 'Incline Push-Up', 'Chest', 'Bodyweight', 'Beginner');
select pg_temp.var('Burpee', 'Conditioning', 'Bodyweight', 'Step-Back Burpee', 'Conditioning', 'Bodyweight', 'Beginner');
select pg_temp.var('Jump Squat', 'Legs', 'Bodyweight', 'Bodyweight Squat', 'Legs', 'Bodyweight', 'Beginner');
select pg_temp.var('Box Jump', 'Legs', 'Box', 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 'Beginner');
select pg_temp.var('Parallel Bar Dip', 'Triceps', 'Bodyweight', 'Bench Dip', 'Triceps', 'Bodyweight', 'Beginner');
select pg_temp.var('Hanging Leg Raise', 'Core', 'Bodyweight', 'Lying Leg Raise', 'Core', 'Bodyweight', 'Beginner');
select pg_temp.var('Mountain Climber', 'Core', 'Bodyweight', 'Plank', 'Core', 'Bodyweight', 'Beginner');
select pg_temp.var('Pistol Squat', 'Legs', 'Bodyweight', 'Split Squat', 'Legs', 'Bodyweight', 'Beginner');
-- Harder (Advanced)
select pg_temp.var('Goblet Squat', 'Legs', 'Dumbbell', 'Front Squat', 'Legs', 'Barbell', 'Advanced');
select pg_temp.var('Dumbbell Bench Press', 'Chest', 'Dumbbell', 'Barbell Bench Press', 'Chest', 'Barbell', 'Advanced');
select pg_temp.var('Lat Pulldown', 'Back', 'Cable', 'Pull-Up', 'Back', 'Bodyweight', 'Advanced');
select pg_temp.var('Glute Bridge', 'Glutes', 'Bodyweight', 'Barbell Hip Thrust', 'Glutes', 'Barbell', 'Advanced');
select pg_temp.var('Incline Push-Up', 'Chest', 'Bodyweight', 'Push-Up', 'Chest', 'Bodyweight', 'Advanced');
select pg_temp.var('Push-Up', 'Chest', 'Bodyweight', 'Decline Push-Up', 'Chest', 'Bodyweight', 'Advanced');
select pg_temp.var('Bodyweight Squat', 'Legs', 'Bodyweight', 'Jump Squat', 'Legs', 'Bodyweight', 'Advanced');
select pg_temp.var('Reverse Lunge', 'Legs', 'Bodyweight', 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 'Advanced');
select pg_temp.var('Split Squat', 'Legs', 'Bodyweight', 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 'Advanced');
select pg_temp.var('Dumbbell Step-Up', 'Legs', 'Dumbbell', 'Box Jump', 'Legs', 'Box', 'Advanced');
select pg_temp.var('Bench Dip', 'Triceps', 'Bodyweight', 'Parallel Bar Dip', 'Triceps', 'Bodyweight', 'Advanced');
select pg_temp.var('Lying Leg Raise', 'Core', 'Bodyweight', 'Hanging Leg Raise', 'Core', 'Bodyweight', 'Advanced');
select pg_temp.var('Plank', 'Core', 'Bodyweight', 'Plank Shoulder Tap', 'Core', 'Bodyweight', 'Advanced');
select pg_temp.var('Inverted Row', 'Back', 'Bodyweight', 'Pull-Up', 'Back', 'Bodyweight', 'Advanced');
select pg_temp.var('Kettlebell Deadlift', 'Posterior Chain', 'Kettlebell', 'Deadlift', 'Posterior Chain', 'Barbell', 'Advanced');

-- ===========================================================================
-- 6) More HC templates
-- ===========================================================================
delete from public.workout_templates where trainer_id is null and slug like 'hc2-%';

do $$
declare t uuid; d uuid;
begin
    -- ---------------- HIIT ----------------
    t := pg_temp.tpl('hc2-hiit-express', 'HIIT Express 30 min', 'HIIT', 'Beginner', 3, 6,
        'Short and intense: 40 s work / 20 s rest. Do the exercises in order as a circuit; the sets are the number of rounds. Rest 1-2 min between rounds. Warm up 5 min first.');
    d := pg_temp.day(t, 'HIIT A - Full Body', 1);
    perform pg_temp.item(d, 1, 'Jump Squat', 'Legs', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 3, 'Kettlebell Swing', 'Posterior Chain', 'Kettlebell', 4, '40 s', 20);
    perform pg_temp.item(d, 4, 'Mountain Climber', 'Core', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 5, 'Burpee', 'Conditioning', 'Bodyweight', 4, '40 s', 90);
    d := pg_temp.day(t, 'HIIT B - Legs & Core', 2);
    perform pg_temp.item(d, 1, 'Reverse Lunge', 'Legs', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 2, 'High Knees', 'Conditioning', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 3, 'Glute Bridge', 'Glutes', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 4, 'Skater Jump', 'Conditioning', 'Bodyweight', 4, '40 s', 20);
    perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 4, '40 s', 90);
    d := pg_temp.day(t, 'HIIT C - Cardio Machines', 3);
    perform pg_temp.item(d, 1, 'Assault Bike Sprint', 'Conditioning', 'Bike', 8, '20 s', 40, 'All-out effort, easy pedaling during rest.');
    perform pg_temp.item(d, 2, 'Rowing Machine', 'Conditioning', 'Rower', 5, '250 m', 60);
    perform pg_temp.item(d, 3, 'Dumbbell Thruster', 'Full Body', 'Dumbbell', 3, '12', 60);

    t := pg_temp.tpl('hc2-hiit-strength', 'HIIT + Strength', 'HIIT', 'Intermediate', 4, 8,
        'Two strength days and two HIIT days. Strength: heavy and controlled. HIIT: 30 s hard / 30 s easy. Example week: Mon Strength A, Tue HIIT, Thu Strength B, Sat HIIT.');
    d := pg_temp.day(t, 'Strength A - Lower', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 3, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '10 each leg', 90);
    perform pg_temp.item(d, 4, 'Plank', 'Core', 'Bodyweight', 3, '45 s', 60);
    d := pg_temp.day(t, 'HIIT 1 - Intervals', 2);
    perform pg_temp.item(d, 1, 'Assault Bike Sprint', 'Conditioning', 'Bike', 10, '30 s', 30);
    perform pg_temp.item(d, 2, 'Burpee', 'Conditioning', 'Bodyweight', 5, '30 s', 30);
    perform pg_temp.item(d, 3, 'Mountain Climber', 'Core', 'Bodyweight', 5, '30 s', 30);
    d := pg_temp.day(t, 'Strength B - Upper', 3);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 2, 'Pull-Up', 'Back', 'Bodyweight', 4, '6-10', 120);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-10', 90);
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each arm', 60);
    d := pg_temp.day(t, 'HIIT 2 - Circuit', 4);
    perform pg_temp.item(d, 1, 'Kettlebell Swing', 'Posterior Chain', 'Kettlebell', 5, '30 s', 30);
    perform pg_temp.item(d, 2, 'Box Jump', 'Legs', 'Box', 5, '30 s', 30);
    perform pg_temp.item(d, 3, 'Rowing Machine', 'Conditioning', 'Rower', 5, '30 s', 30);
    perform pg_temp.item(d, 4, 'Jump Rope', 'Conditioning', 'Jump Rope', 5, '30 s', 60);

    -- ---------------- HYROX ----------------
    t := pg_temp.tpl('hc2-hyrox-beginner', 'HYROX Beginner', 'HYROX', 'Beginner', 3, 8,
        'First HYROX: learn every station with light loads and build running fitness. Keep the runs easy and focus on smooth technique at the stations.');
    d := pg_temp.day(t, 'Stations Technique', 1);
    perform pg_temp.item(d, 1, 'SkiErg', 'Conditioning', 'SkiErg', 4, '250 m', 90);
    perform pg_temp.item(d, 2, 'Sled Push', 'Full Body', 'Sled', 4, '15 m', 90, 'Light load, long strong steps.');
    perform pg_temp.item(d, 3, 'Sled Pull', 'Full Body', 'Sled', 4, '15 m', 90);
    perform pg_temp.item(d, 4, 'Farmer''s Carry', 'Full Body', 'Kettlebell', 3, '40 m', 90);
    perform pg_temp.item(d, 5, 'Wall Ball', 'Full Body', 'Medicine Ball', 3, '15', 90);
    d := pg_temp.day(t, 'Easy Run + Strength', 2);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '25-30 min', 0, 'Conversational pace.');
    perform pg_temp.item(d, 2, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '12', 60);
    perform pg_temp.item(d, 3, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '10 each leg', 60);
    perform pg_temp.item(d, 4, 'Plank', 'Core', 'Bodyweight', 3, '40 s', 45);
    d := pg_temp.day(t, 'Mini Simulation', 3);
    perform pg_temp.item(d, 1, 'Run Intervals', 'Conditioning', 'Running', 4, '500 m', 0, 'Each round: 500 m run, then the stations below.');
    perform pg_temp.item(d, 2, 'Rowing Machine', 'Conditioning', 'Rower', 4, '250 m', 0);
    perform pg_temp.item(d, 3, 'Burpee Broad Jump', 'Conditioning', 'Bodyweight', 4, '10 m', 0);
    perform pg_temp.item(d, 4, 'Wall Ball', 'Full Body', 'Medicine Ball', 4, '10', 120);

    t := pg_temp.tpl('hc2-hyrox-advanced', 'HYROX Advanced - 5 Days', 'HYROX', 'Advanced', 5, 12,
        'For competitive athletes. Two run sessions, two strength/stations sessions and one long race simulation per week. Track station times every week.');
    d := pg_temp.day(t, 'Threshold Run', 1);
    perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0);
    perform pg_temp.item(d, 2, 'Run Intervals', 'Conditioning', 'Running', 5, '1.5 km', 90, 'Threshold pace (RPE 8/10).');
    perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '10 min', 0);
    d := pg_temp.day(t, 'Heavy Strength', 2);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 5, '5', 180);
    perform pg_temp.item(d, 2, 'Deadlift', 'Posterior Chain', 'Barbell', 4, '5', 180);
    perform pg_temp.item(d, 3, 'Sled Push', 'Full Body', 'Sled', 5, '25 m', 120, 'Heavier than race weight.');
    perform pg_temp.item(d, 4, 'Sandbag Lunge', 'Legs', 'Sandbag', 4, '25 m', 90);
    d := pg_temp.day(t, 'Ergs & Carries', 3);
    perform pg_temp.item(d, 1, 'SkiErg', 'Conditioning', 'SkiErg', 5, '1000 m', 120, 'Race pace.');
    perform pg_temp.item(d, 2, 'Rowing Machine', 'Conditioning', 'Rower', 5, '1000 m', 120, 'Race pace.');
    perform pg_temp.item(d, 3, 'Farmer''s Carry', 'Full Body', 'Kettlebell', 5, '50 m', 60);
    d := pg_temp.day(t, 'Long Easy Run', 4);
    perform pg_temp.item(d, 1, 'Long Run', 'Conditioning', 'Running', 1, '60-75 min', 0, 'Easy pace (RPE 4-5/10).');
    d := pg_temp.day(t, 'Full Race Simulation', 5);
    perform pg_temp.item(d, 1, 'Run Intervals', 'Conditioning', 'Running', 8, '1 km', 0, 'Each round: 1 km run, then one station in race order.');
    perform pg_temp.item(d, 2, 'Sled Pull', 'Full Body', 'Sled', 2, '50 m', 0);
    perform pg_temp.item(d, 3, 'Burpee Broad Jump', 'Conditioning', 'Bodyweight', 1, '80 m', 0);
    perform pg_temp.item(d, 4, 'Wall Ball', 'Full Body', 'Medicine Ball', 1, '100', 0);

    -- ---------------- Hypertrophy ----------------
    t := pg_temp.tpl('hc2-fullbody-2', 'Full Body - 2 Days', 'Hypertrophy', 'Beginner', 2, 8,
        'For busy clients training twice a week. Every session trains the whole body. Leave at least 2 days between sessions.');
    d := pg_temp.day(t, 'Full Body A', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 2, '12-15', 60);
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '30 s', 45);
    d := pg_temp.day(t, 'Full Body B', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '12', 60);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '12', 60);

    t := pg_temp.tpl('hc2-ppl-6', 'Push Pull Legs - 6 Days', 'Hypertrophy', 'Advanced', 6, 10,
        'High-volume split: each muscle twice a week. A days are heavier, B days use more reps. Example week: Push A, Pull A, Legs A, Push B, Pull B, Legs B, rest.');
    d := pg_temp.day(t, 'Push A', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '5-7', 150);
    perform pg_temp.item(d, 2, 'Overhead Press', 'Shoulders', 'Barbell', 3, '6-8', 120);
    perform pg_temp.item(d, 3, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-10', 90);
    perform pg_temp.item(d, 4, 'Cable Lateral Raise', 'Shoulders', 'Cable', 4, '12-15', 60);
    perform pg_temp.item(d, 5, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 3, '8-10', 90);
    d := pg_temp.day(t, 'Pull A', 2);
    perform pg_temp.item(d, 1, 'Deadlift', 'Posterior Chain', 'Barbell', 3, '5', 180);
    perform pg_temp.item(d, 2, 'Pull-Up', 'Back', 'Bodyweight', 4, '6-8', 120);
    perform pg_temp.item(d, 3, 'Barbell Row', 'Back', 'Barbell', 3, '8-10', 90);
    perform pg_temp.item(d, 4, 'Face Pull', 'Shoulders', 'Cable', 3, '15', 60);
    perform pg_temp.item(d, 5, 'Barbell Curl', 'Biceps', 'Barbell', 3, '8-10', 60);
    d := pg_temp.day(t, 'Legs A', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '5-7', 180);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8', 120);
    perform pg_temp.item(d, 3, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Standing Calf Raise', 'Calves', 'Machine', 4, '10-12', 60);
    d := pg_temp.day(t, 'Push B', 4);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 4, '10-12', 90);
    perform pg_temp.item(d, 2, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 4, '15-20', 45);
    perform pg_temp.item(d, 5, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 3, '12-15', 60);
    d := pg_temp.day(t, 'Pull B', 5);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '10-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 4, '10-12', 90);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '12 each arm', 60);
    perform pg_temp.item(d, 4, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '15', 45);
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '12', 60);
    d := pg_temp.day(t, 'Legs B', 6);
    perform pg_temp.item(d, 1, 'Front Squat', 'Legs', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 2, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '10 each leg', 90);
    perform pg_temp.item(d, 3, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Leg Extension', 'Quadriceps', 'Machine', 3, '15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 4, '15', 45);

    t := pg_temp.tpl('hc2-body-part-5', 'Body Part Split - 5 Days', 'Hypertrophy', 'Advanced', 5, 8,
        'Classic bodybuilding split, one muscle group per day with high volume. Example week: Mon Chest, Tue Back, Wed Legs, Thu Shoulders, Fri Arms.');
    d := pg_temp.day(t, 'Chest', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '6-8', 150);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 4, '8-10', 90);
    perform pg_temp.item(d, 3, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Parallel Bar Dip', 'Triceps', 'Bodyweight', 3, '8-12', 90);
    d := pg_temp.day(t, 'Back', 2);
    perform pg_temp.item(d, 1, 'Pull-Up', 'Back', 'Bodyweight', 4, '6-10', 120);
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '12', 60);
    d := pg_temp.day(t, 'Legs', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '6-8', 180);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 4, '10-12', 90);
    perform pg_temp.item(d, 3, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '12', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-15', 60);
    d := pg_temp.day(t, 'Shoulders', 4);
    perform pg_temp.item(d, 1, 'Overhead Press', 'Shoulders', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 4, '12-15', 60);
    perform pg_temp.item(d, 3, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '15', 45);
    perform pg_temp.item(d, 4, 'Face Pull', 'Shoulders', 'Cable', 3, '15', 60);
    d := pg_temp.day(t, 'Arms', 5);
    perform pg_temp.item(d, 1, 'Barbell Curl', 'Biceps', 'Barbell', 4, '8-10', 60);
    perform pg_temp.item(d, 2, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 4, '8-10', 90);
    perform pg_temp.item(d, 3, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    perform pg_temp.item(d, 4, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '12-15', 60);

    t := pg_temp.tpl('hc2-glutes-legs', 'Glutes & Legs Focus', 'Hypertrophy', 'Intermediate', 4, 8,
        'Lower-body focus with two glute/leg days and two lighter upper-body days. Example week: Mon Glutes, Tue Upper, Thu Legs, Fri Upper + Core.');
    d := pg_temp.day(t, 'Glutes', 1);
    perform pg_temp.item(d, 1, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 3, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '10 each leg', 90);
    perform pg_temp.item(d, 4, 'Cable Kickback', 'Glutes', 'Cable', 3, '12-15 each leg', 45);
    perform pg_temp.item(d, 5, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15-20', 45);
    d := pg_temp.day(t, 'Upper Body', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 60);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    d := pg_temp.day(t, 'Legs', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '6-8', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '12 each leg', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '12', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 3, '15', 45);
    d := pg_temp.day(t, 'Upper + Core', 4);
    perform pg_temp.item(d, 1, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '12 each arm', 60);
    perform pg_temp.item(d, 3, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '20', 45);
    perform pg_temp.item(d, 4, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 45);
    perform pg_temp.item(d, 5, 'Side Plank', 'Core', 'Bodyweight', 3, '30 s each side', 30);

    -- ---------------- Strength ----------------
    t := pg_temp.tpl('hc2-strength-4', 'Strength 4 Days - Powerbuilding', 'Strength', 'Advanced', 4, 12,
        'Squat, bench, deadlift and press each get a heavy day, plus accessories for size. Increase the load 2.5 kg when all sets are completed with good technique.');
    d := pg_temp.day(t, 'Squat Day', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 5, '5', 180);
    perform pg_temp.item(d, 2, 'Front Squat', 'Legs', 'Barbell', 3, '6', 150);
    perform pg_temp.item(d, 3, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10', 60);
    perform pg_temp.item(d, 4, 'Hanging Leg Raise', 'Core', 'Bodyweight', 3, '10', 60);
    d := pg_temp.day(t, 'Bench Day', 2);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 5, '5', 180);
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 3, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-10', 90);
    perform pg_temp.item(d, 4, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '12', 60);
    d := pg_temp.day(t, 'Deadlift Day', 3);
    perform pg_temp.item(d, 1, 'Deadlift', 'Posterior Chain', 'Barbell', 5, '3', 210);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8', 120);
    perform pg_temp.item(d, 3, 'Pull-Up', 'Back', 'Bodyweight', 4, '6-8', 120);
    perform pg_temp.item(d, 4, 'Farmer''s Carry', 'Full Body', 'Kettlebell', 3, '40 m', 90);
    d := pg_temp.day(t, 'Press Day', 4);
    perform pg_temp.item(d, 1, 'Overhead Press', 'Shoulders', 'Barbell', 5, '5', 150);
    perform pg_temp.item(d, 2, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 3, '6-8', 120);
    perform pg_temp.item(d, 3, 'Chin-Up', 'Back', 'Bodyweight', 3, '6-10', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);

    -- ---------------- Fat loss ----------------
    t := pg_temp.tpl('hc2-fat-loss-4', 'Fat Loss - Strength & Conditioning', 'Fat Loss', 'Intermediate', 4, 8,
        'Keep muscle while losing fat: two strength days with short rests and two conditioning days. Pair with the nutrition plan. Example week: Mon, Tue, Thu, Sat.');
    d := pg_temp.day(t, 'Strength - Lower', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 4, '10-12', 60);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 4, '10-12', 60);
    perform pg_temp.item(d, 3, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 3, '10 each leg', 60);
    perform pg_temp.item(d, 4, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 45);
    d := pg_temp.day(t, 'Conditioning - Intervals', 2);
    perform pg_temp.item(d, 1, 'Rowing Machine', 'Conditioning', 'Rower', 6, '1 min', 60, 'Hard effort (RPE 8/10).');
    perform pg_temp.item(d, 2, 'Kettlebell Swing', 'Posterior Chain', 'Kettlebell', 4, '20', 45);
    perform pg_temp.item(d, 3, 'Jump Rope', 'Conditioning', 'Jump Rope', 4, '60 s', 30);
    d := pg_temp.day(t, 'Strength - Upper', 3);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 4, '10-12', 60);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 4, '10-12', 60);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 60);
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '12 each arm', 45);
    d := pg_temp.day(t, 'Conditioning - Long Steady', 4);
    perform pg_temp.item(d, 1, 'Incline Treadmill Walk', 'Conditioning', 'Treadmill', 1, '35-45 min', 0, 'Brisk pace, you can still talk.');
    perform pg_temp.item(d, 2, 'Plank', 'Core', 'Bodyweight', 3, '45 s', 45);

    t := pg_temp.tpl('hc2-fat-loss-home', 'Fat Loss at Home - No Equipment', 'Fat Loss', 'Beginner', 3, 6,
        'No equipment needed. Do each circuit 3-4 rounds with 20 s between exercises and 90 s between rounds. Add a 30 min walk on rest days.');
    d := pg_temp.day(t, 'Circuit A', 1);
    perform pg_temp.item(d, 1, 'Bodyweight Squat', 'Legs', 'Bodyweight', 3, '15', 20);
    perform pg_temp.item(d, 2, 'Incline Push-Up', 'Chest', 'Bodyweight', 3, '10', 20);
    perform pg_temp.item(d, 3, 'Reverse Lunge', 'Legs', 'Bodyweight', 3, '10 each leg', 20);
    perform pg_temp.item(d, 4, 'Mountain Climber', 'Core', 'Bodyweight', 3, '30 s', 90);
    d := pg_temp.day(t, 'Circuit B', 2);
    perform pg_temp.item(d, 1, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 20);
    perform pg_temp.item(d, 2, 'Inverted Row', 'Back', 'Bodyweight', 3, '10', 20);
    perform pg_temp.item(d, 3, 'High Knees', 'Conditioning', 'Bodyweight', 3, '30 s', 20);
    perform pg_temp.item(d, 4, 'Plank', 'Core', 'Bodyweight', 3, '30 s', 90);
    d := pg_temp.day(t, 'Circuit C', 3);
    perform pg_temp.item(d, 1, 'Jump Squat', 'Legs', 'Bodyweight', 3, '12', 20);
    perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 3, '8-10', 20);
    perform pg_temp.item(d, 3, 'Step-Back Burpee', 'Conditioning', 'Bodyweight', 3, '10', 20);
    perform pg_temp.item(d, 4, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 90);

    -- ---------------- Endurance ----------------
    t := pg_temp.tpl('hc2-muscular-endurance', 'Muscular Endurance', 'Endurance', 'Intermediate', 3, 8,
        'Higher reps and short rests to train the muscles to work longer without tiring. Ideal for sports, HYROX base and general fitness.');
    d := pg_temp.day(t, 'Endurance A', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '15-20', 45);
    perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 3, '15-20', 45);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '15-20', 45);
    perform pg_temp.item(d, 4, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '20 each leg', 45);
    perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 3, '60 s', 30);
    d := pg_temp.day(t, 'Engine', 2);
    perform pg_temp.item(d, 1, 'Rowing Machine', 'Conditioning', 'Rower', 1, '20 min', 0, 'Steady pace (RPE 6/10).');
    perform pg_temp.item(d, 2, 'Assault Bike Sprint', 'Conditioning', 'Bike', 1, '15 min', 0, 'Steady pace (RPE 6/10).');
    d := pg_temp.day(t, 'Endurance B', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '20', 45);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '15-20', 45);
    perform pg_temp.item(d, 3, 'Kettlebell Swing', 'Posterior Chain', 'Kettlebell', 3, '25', 45);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '15', 45);
    perform pg_temp.item(d, 5, 'Farmer''s Carry', 'Full Body', 'Kettlebell', 3, '60 m', 60);

    t := pg_temp.tpl('hc2-hybrid', 'Hybrid - Run + Strength', 'Endurance', 'Intermediate', 4, 10,
        'Two runs and two full-body strength sessions per week. Keep easy runs easy; strength stays heavy with low reps so it does not tire the legs too much.');
    d := pg_temp.day(t, 'Strength A', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '5', 150);
    perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '5', 150);
    perform pg_temp.item(d, 3, 'Pull-Up', 'Back', 'Bodyweight', 3, '6-8', 90);
    perform pg_temp.item(d, 4, 'Single-Leg Calf Raise', 'Calves', 'Bodyweight', 3, '12 each leg', 45);
    d := pg_temp.day(t, 'Intervals Run', 2);
    perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0);
    perform pg_temp.item(d, 2, 'Run Intervals', 'Conditioning', 'Running', 6, '800 m', 90, 'Hard but steady (RPE 8/10).');
    perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '10 min', 0);
    d := pg_temp.day(t, 'Strength B', 3);
    perform pg_temp.item(d, 1, 'Deadlift', 'Posterior Chain', 'Barbell', 4, '4', 180);
    perform pg_temp.item(d, 2, 'Overhead Press', 'Shoulders', 'Barbell', 4, '5', 120);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8 each arm', 60);
    perform pg_temp.item(d, 4, 'Side Plank', 'Core', 'Bodyweight', 3, '30 s each side', 30);
    d := pg_temp.day(t, 'Long Run', 4);
    perform pg_temp.item(d, 1, 'Long Run', 'Conditioning', 'Running', 1, '45-60 min', 0, 'Easy pace (RPE 4-5/10).');

    -- ---------------- General fitness / mobility ----------------
    t := pg_temp.tpl('hc2-functional', 'Functional Fitness', 'General Fitness', 'Intermediate', 3, 8,
        'Strength for everyday life: carrying, pushing, pulling, squatting and rotating. Good for clients who want to feel fit, move well and stay injury-free.');
    d := pg_temp.day(t, 'Functional A', 1);
    perform pg_temp.item(d, 1, 'Kettlebell Deadlift', 'Posterior Chain', 'Kettlebell', 3, '10', 90);
    perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 3, '10-12', 60);
    perform pg_temp.item(d, 3, 'Farmer''s Carry', 'Full Body', 'Kettlebell', 3, '40 m', 60);
    perform pg_temp.item(d, 4, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 3, '10 each leg', 60);
    perform pg_temp.item(d, 5, 'Pallof Press', 'Core', 'Cable', 3, '10 each side', 45);
    d := pg_temp.day(t, 'Functional B', 2);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each arm', 60);
    perform pg_temp.item(d, 3, 'Kettlebell Swing', 'Posterior Chain', 'Kettlebell', 3, '15', 60);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10', 60);
    perform pg_temp.item(d, 5, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 45);
    d := pg_temp.day(t, 'Functional C', 3);
    perform pg_temp.item(d, 1, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '10 each leg', 60);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 60);
    perform pg_temp.item(d, 3, 'Sled Push', 'Full Body', 'Sled', 4, '20 m', 90);
    perform pg_temp.item(d, 4, 'Side Plank', 'Core', 'Bodyweight', 3, '30 s each side', 30);

    t := pg_temp.tpl('hc2-mobility-core', 'Mobility & Core', 'Mobility', 'Beginner', 2, 6,
        'Two short sessions (25-30 min) to move better and protect the back. Can be added to any program on rest days. Move slowly and breathe.');
    d := pg_temp.day(t, 'Mobility Flow', 1);
    perform pg_temp.item(d, 1, 'Cat-Cow', 'Mobility', 'Bodyweight', 2, '10', 15);
    perform pg_temp.item(d, 2, 'World''s Greatest Stretch', 'Mobility', 'Bodyweight', 2, '5 each side', 15);
    perform pg_temp.item(d, 3, '90/90 Hip Switch', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    perform pg_temp.item(d, 4, 'Thoracic Rotation', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    perform pg_temp.item(d, 5, 'Deep Squat Hold', 'Mobility', 'Bodyweight', 3, '30 s', 30);
    d := pg_temp.day(t, 'Core Stability', 2);
    perform pg_temp.item(d, 1, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 30);
    perform pg_temp.item(d, 2, 'Bird Dog', 'Core', 'Bodyweight', 3, '10 each side', 30);
    perform pg_temp.item(d, 3, 'Side Plank', 'Core', 'Bodyweight', 3, '30 s each side', 30);
    perform pg_temp.item(d, 4, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 30);
    perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 30);
end;
$$;

-- Check: number of HC templates now available.
select count(*) as hc_templates from public.workout_templates where trainer_id is null;
