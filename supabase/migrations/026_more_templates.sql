-- 026: More HC templates (PPL variations, hybrid strength + running, 50-minute full body, mobility, glutes)
--      and extra exercises in the shared library.
-- Safe to run more than once. Programs already created for clients are copies and do not change.

-- ===========================================================================
-- Helpers (temporary, for this script only)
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

-- ===========================================================================
-- Extra exercises for the shared library (only added if the name does not exist yet)
-- ===========================================================================
select pg_temp.ex(n, g, e) from (values
    ('Incline Barbell Bench Press', 'Chest', 'Barbell'),
    ('Pec Deck', 'Chest', 'Machine'),
    ('Machine Chest Press', 'Chest', 'Machine'),
    ('Dumbbell Fly', 'Chest', 'Dumbbell'),
    ('Dumbbell Floor Press', 'Chest', 'Dumbbell'),
    ('Incline Dumbbell Curl', 'Biceps', 'Dumbbell'),
    ('Cable Hammer Curl', 'Biceps', 'Cable'),
    ('Concentration Curl', 'Biceps', 'Dumbbell'),
    ('Triceps Bar Pushdown', 'Triceps', 'Cable'),
    ('Dumbbell Skull Crusher', 'Triceps', 'Dumbbell'),
    ('Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell'),
    ('Cable Triceps Kickback', 'Triceps', 'Cable'),
    ('Reverse-Grip Lat Pulldown', 'Back', 'Cable'),
    ('Underhand Barbell Row', 'Back', 'Barbell'),
    ('Straight-Arm Pulldown', 'Back', 'Cable'),
    ('Machine Lat Pulldown', 'Back', 'Machine'),
    ('Chest-Supported Dumbbell Row', 'Back', 'Dumbbell'),
    ('Reverse Pec Deck', 'Shoulders', 'Machine'),
    ('Hack Squat', 'Legs', 'Machine'),
    ('Reverse Nordic', 'Quadriceps', 'Bodyweight'),
    ('Seated Leg Curl', 'Hamstrings', 'Machine'),
    ('Single-Leg Romanian Deadlift', 'Hamstrings', 'Dumbbell'),
    ('Good Morning', 'Hamstrings', 'Barbell'),
    ('Nordic Hamstring Curl', 'Hamstrings', 'Bodyweight'),
    ('Sumo Deadlift', 'Posterior Chain', 'Barbell'),
    ('Dumbbell Sumo Squat', 'Glutes', 'Dumbbell'),
    ('Cable Hip Extension', 'Glutes', 'Cable'),
    ('Cable Hip Abduction', 'Glutes', 'Cable'),
    ('Side-Lying Hip Abduction', 'Glutes', 'Bodyweight'),
    ('Clamshell', 'Glutes', 'Band'),
    ('Dumbbell Calf Raise', 'Calves', 'Dumbbell'),
    ('Leg Press Calf Raise', 'Calves', 'Machine'),
    ('Seated Dumbbell Calf Raise', 'Calves', 'Dumbbell'),
    ('Crunch', 'Core', 'Bodyweight'),
    ('Reverse Crunch', 'Core', 'Bodyweight'),
    ('Cable Crunch', 'Core', 'Cable'),
    ('Ab Wheel Rollout', 'Core', 'Ab Wheel'),
    ('Bicycle Crunch', 'Core', 'Bodyweight'),
    ('Flutter Kicks', 'Core', 'Bodyweight'),
    ('Exercise Bike', 'Conditioning', 'Bike'),
    ('Doorway Chest Stretch', 'Mobility', 'Bodyweight'),
    ('Shoulder Pass-Through with Stick', 'Mobility', 'Stick'),
    ('Side-Lying Open Book', 'Mobility', 'Bodyweight'),
    ('Kneeling Wall Thoracic Rotation', 'Mobility', 'Bodyweight'),
    ('Band Hamstring Stretch', 'Mobility', 'Band'),
    ('Straddle Adductor Stretch', 'Mobility', 'Bodyweight'),
    ('Lateral Lunge Hip Mobility', 'Mobility', 'Bodyweight'),
    ('Half-Kneeling Hip Flexor Stretch', 'Mobility', 'Bodyweight'),
    ('Knee-to-Wall Ankle Mobility', 'Mobility', 'Bodyweight')
) as x(n, g, e);

-- ===========================================================================
-- New HC templates (replace earlier 'hc3-' versions if this is run again)
-- ===========================================================================
delete from public.workout_templates where trainer_id is null and slug like 'hc3-%';

do $$
declare t uuid; d uuid;
    rules constant text := ' Work sets: stop 1-2 reps before failure. Rest 2-3 min on the big lifts, 1-2 min on the smaller ones. "each side" = reps per arm or leg.';
begin
    -- ======================= PUSH / PULL / LEGS VARIATIONS =======================
    t := pg_temp.tpl('hc3-ppl-3', 'Push Pull Legs - 3 Days', 'Hypertrophy', 'Intermediate', 3, 8,
        'Classic split with one push, one pull and one leg day. Suggested week: Mon Push, Wed Pull, Fri Legs.' || rules);
    d := pg_temp.day(t, 'Push - Chest, Shoulders, Triceps', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 4, '6-10', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 4, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '10-15', 60);
    d := pg_temp.day(t, 'Pull - Back & Biceps', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '8-12', 90, 'Wide grip.');
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 4, '8-12', 90);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 2, '10-15 each side', 60);
    perform pg_temp.item(d, 4, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '8-12 each side', 60, 'Alternate arms.');
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-15', 60);
    d := pg_temp.day(t, 'Legs & Core', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 4, '6-10', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 4, '8-12', 90);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 4, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 4, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 4, '10-15', 45);
    perform pg_temp.item(d, 6, 'Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);

    t := pg_temp.tpl('hc3-ppl-upper-4', 'Push Pull Legs + Upper - 4 Days', 'Hypertrophy', 'Intermediate', 4, 8,
        'PPL plus one extra upper-body day. Suggested week: Mon Push, Tue Pull, Thu Legs, Sat Upper.' || rules);
    d := pg_temp.day(t, 'Push', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '10-15', 60);
    d := pg_temp.day(t, 'Pull', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '8-12', 90, 'Wide grip.');
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 4, '8-12', 90);
    perform pg_temp.item(d, 3, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-20', 60);
    perform pg_temp.item(d, 4, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '8-12 each side', 60, 'Alternate arms.');
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-15', 60);
    d := pg_temp.day(t, 'Legs', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 4, '6-10', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 4, '8-12', 90);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 4, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 4, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 4, '10-15', 45);
    perform pg_temp.item(d, 6, 'Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
    d := pg_temp.day(t, 'Upper Body', 4);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Fly', 'Chest', 'Dumbbell', 2, '10-15', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-15 each side', 60);
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 60);

    t := pg_temp.tpl('hc3-ppl-full-4', 'Push Pull Legs + Full Body - 4 Days', 'Hypertrophy', 'Intermediate', 4, 8,
        'PPL plus a full-body day to hit every muscle twice. Suggested week: Mon Push, Tue Pull, Thu Legs, Sat Full Body.' || rules);
    d := pg_temp.day(t, 'Push', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Skull Crusher', 'Triceps', 'Dumbbell', 2, '10-15', 60);
    d := pg_temp.day(t, 'Pull', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90, 'Wide grip.');
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 2, '10-15 each side', 60);
    perform pg_temp.item(d, 4, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '8-12 each side', 60, 'Alternate arms.');
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-15', 60);
    d := pg_temp.day(t, 'Legs', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 4, '10-15', 45);
    perform pg_temp.item(d, 6, 'Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
    d := pg_temp.day(t, 'Full Body', 4);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    perform pg_temp.item(d, 6, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);

    t := pg_temp.tpl('hc3-ppl-ul-5', 'Push Pull Legs + Upper/Lower - 5 Days', 'Hypertrophy', 'Advanced', 5, 10,
        'Five sessions: PPL early in the week, Upper and Lower at the end. Suggested week: Mon Push, Tue Pull, Wed Legs, Fri Upper, Sat Lower.' || rules);
    d := pg_temp.day(t, 'Push', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 2, '10-15', 60);
    d := pg_temp.day(t, 'Pull', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90, 'Wide grip.');
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-20', 60);
    perform pg_temp.item(d, 4, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '8-12 each side', 60, 'Alternate arms.');
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-15', 60);
    perform pg_temp.item(d, 6, 'Face Pull', 'Shoulders', 'Cable', 2, '15', 45);
    d := pg_temp.day(t, 'Legs', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 3, '10-15', 45);
    perform pg_temp.item(d, 6, 'Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
    d := pg_temp.day(t, 'Upper Body', 4);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Fly', 'Chest', 'Dumbbell', 2, '10-15', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-15 each side', 60);
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 60);
    d := pg_temp.day(t, 'Lower Body', 5);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    perform pg_temp.item(d, 6, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);

    -- ======================= HYBRID: STRENGTH + RUNNING =======================
    t := pg_temp.tpl('hc3-hybrid-starter', 'Hybrid Starter - A/B + 2 Easy Runs', 'Endurance', 'Beginner', 5, 8,
        'Muscle, strength and fitness in one plan. Week 1: Mon A, Tue Run, Wed B, Thu recovery (rest or easy walk), Fri A, Sat Run, Sun rest. Week 2: B, A, B - keep alternating. Runs are easy: you can talk while running.' || rules);
    d := pg_temp.day(t, 'Strength A - Full Body', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '6-10', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90, 'V-handle (close grip).');
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 30);
    d := pg_temp.day(t, 'Easy Run', 2);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '20-40 min', 0, 'Easy pace (effort 3-4/10). Duration based on your current level.');
    d := pg_temp.day(t, 'Strength B - Full Body', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 30);

    t := pg_temp.tpl('hc3-hybrid-fb-3', 'Hybrid - Full Body 3x + 2 Runs', 'Endurance', 'Intermediate', 5, 10,
        'Three full-body sessions and two easy runs. Suggested week: Mon Full A, Tue Easy Run, Wed Full B, Fri Full C, Sat Long Run. Rest Thu and Sun. Make the long run only as long as your current base allows.' || rules);
    d := pg_temp.day(t, 'Full Body A', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '4-6', 180);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 120);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '6-10 each side', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 3, '10-15', 45);
    perform pg_temp.item(d, 7, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 45);
    d := pg_temp.day(t, 'Easy Run', 2);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '30-45 min', 0, 'Easy pace (effort 3-4/10): you can speak in full sentences.');
    d := pg_temp.day(t, 'Full Body B', 3);
    perform pg_temp.item(d, 1, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '5-8', 150);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Leg Press', 'Legs', 'Machine', 3, '10-15', 90);
    perform pg_temp.item(d, 5, 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '8-12', 60);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60);
    perform pg_temp.item(d, 7, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    d := pg_temp.day(t, 'Full Body C', 4);
    perform pg_temp.item(d, 1, 'Leg Extension', 'Quadriceps', 'Machine', 2, '12-15', 60);
    perform pg_temp.item(d, 2, 'Seated Leg Curl', 'Hamstrings', 'Machine', 2, '10-15', 60);
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '6-10', 90);
    perform pg_temp.item(d, 6, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 2, '12-20', 60);
    perform pg_temp.item(d, 7, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 30);
    d := pg_temp.day(t, 'Long Run', 5);
    perform pg_temp.item(d, 1, 'Long Run', 'Conditioning', 'Running', 1, '50-75 min', 0, 'Easy pace (effort 3-4/10). Only as long as your base already allows.');

    t := pg_temp.tpl('hc3-hybrid-ul-tempo', 'Hybrid - Upper/Lower + Tempo Run', 'Endurance', 'Intermediate', 4, 10,
        'Four strength sessions and two runs. Suggested week: Mon Upper A + Easy Run, Tue Lower A, Thu Upper B + Tempo Run, Sat Lower B. Rest Wed, Fri and Sun. On double days, separate run and weights by about 6 hours if possible.' || rules);
    d := pg_temp.day(t, 'Upper A', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 4, '4-6', 150);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 4, '6-8', 120);
    perform pg_temp.item(d, 3, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 60);
    perform pg_temp.item(d, 7, 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-15', 60);
    d := pg_temp.day(t, 'Easy Run', 2);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '30-40 min', 0, 'Easy pace (effort 3-4/10): you can speak in full sentences.');
    d := pg_temp.day(t, 'Lower A', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '4-6', 180);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '6-8', 150);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 3, '8-15', 45);
    perform pg_temp.item(d, 6, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
    d := pg_temp.day(t, 'Upper B', 4);
    perform pg_temp.item(d, 1, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '6-8', 120);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '6-10', 120);
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12 each side', 90);
    perform pg_temp.item(d, 5, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 2, '10-15', 60);
    perform pg_temp.item(d, 7, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-15', 60);
    d := pg_temp.day(t, 'Tempo Run', 5);
    perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0, 'Easy.');
    perform pg_temp.item(d, 2, 'Tempo Run', 'Conditioning', 'Running', 1, '20 min', 0, 'Firm, steady effort (7/10).');
    perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '15 min', 0, 'Easy.');
    d := pg_temp.day(t, 'Lower B', 6);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 4, '8-12', 120);
    perform pg_temp.item(d, 2, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '6-10', 120);
    perform pg_temp.item(d, 3, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 2, '8-12 each side', 90);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    perform pg_temp.item(d, 6, 'Ab Wheel Rollout', 'Core', 'Ab Wheel', 3, '8-12', 60);

    t := pg_temp.tpl('hc3-hybrid-ppl-ul', 'Hybrid - PPL + Upper/Lower + 2 Runs', 'Endurance', 'Advanced', 5, 10,
        'Five strength sessions and two short easy runs. Suggested week: Mon Push + Easy Run, Tue Pull, Wed Legs, Fri Upper + Easy Run, Sat Lower. Rest Thu and Sun. On double days, separate run and weights by about 6 hours if possible.' || rules);
    d := pg_temp.day(t, 'Push', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '4-6', 150);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '6-10', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 2, '10-15', 60);
    d := pg_temp.day(t, 'Easy Run', 2);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '25-35 min', 0, 'Easy pace (effort 3-4/10).');
    d := pg_temp.day(t, 'Pull', 3);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '6-10 each side', 90);
    perform pg_temp.item(d, 3, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 4, 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '8-12', 60);
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-15', 60);
    perform pg_temp.item(d, 6, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 45);
    d := pg_temp.day(t, 'Legs', 4);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '4-6', 180);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '6-8', 150);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 2, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 3, '10-15', 45);
    perform pg_temp.item(d, 6, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
    d := pg_temp.day(t, 'Upper Body', 5);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-15 each side', 60);
    d := pg_temp.day(t, 'Lower Body', 6);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 120);
    perform pg_temp.item(d, 2, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '6-10', 120);
    perform pg_temp.item(d, 3, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 2, '8-12 each side', 90);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    perform pg_temp.item(d, 6, 'Ab Wheel Rollout', 'Core', 'Ab Wheel', 2, '8-12', 60);

    t := pg_temp.tpl('hc3-hybrid-legs-torso', 'Hybrid - Legs / Torso / Full + 3 Runs', 'Endurance', 'Intermediate', 6, 10,
        'Three strength sessions and three easy runs. Suggested week: Mon Legs, Tue Torso + Easy Run, Wed Easy Run, Thu Full Body, Sat Long Run. Rest Fri and Sun. Make the long run only as long as your base allows.' || rules);
    d := pg_temp.day(t, 'Legs', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '4-6', 180);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '6-8', 150);
    perform pg_temp.item(d, 3, 'Leg Press', 'Legs', 'Machine', 3, '10-15', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 4, '10-15', 45);
    perform pg_temp.item(d, 6, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 45);
    d := pg_temp.day(t, 'Torso', 2);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 4, '4-6', 150);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 4, '6-10', 120);
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12 each side', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60);
    perform pg_temp.item(d, 7, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '10-15 each side', 60);
    d := pg_temp.day(t, 'Easy Run 1', 3);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '35-50 min', 0, 'Easy pace (effort 3-4/10): you can speak in full sentences.');
    d := pg_temp.day(t, 'Easy Run 2', 4);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '30-45 min', 0, 'Easy pace (effort 3-4/10): you can speak in full sentences.');
    d := pg_temp.day(t, 'Full Body', 5);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '6-10', 90);
    perform pg_temp.item(d, 6, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    perform pg_temp.item(d, 7, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
    d := pg_temp.day(t, 'Long Run', 6);
    perform pg_temp.item(d, 1, 'Long Run', 'Conditioning', 'Running', 1, '60-90 min', 0, 'Easy pace (effort 3-4/10). Only as long as your base already allows.');

    t := pg_temp.tpl('hc3-hybrid-ul-intervals', 'Hybrid - Upper/Lower + Run Intervals', 'Endurance', 'Advanced', 6, 12,
        'Four strength sessions and three runs (one with intervals). Suggested week: Mon Lower A, Tue Upper A + Easy Run, Wed Intervals, Fri Lower B, Sat Upper B + Easy Run. Rest Thu and Sun. No sprinting on intervals: firm but controlled.' || rules);
    d := pg_temp.day(t, 'Lower A', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '3-5', 180);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '5-8', 150);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Quadriceps', 'Machine', 2, '10-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 3, '8-15', 45);
    perform pg_temp.item(d, 6, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 45);
    d := pg_temp.day(t, 'Upper A', 2);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 4, '3-5', 180);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 4, '5-8', 120);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '6-8', 120);
    perform pg_temp.item(d, 4, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 60);
    perform pg_temp.item(d, 7, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-15 each side', 60);
    d := pg_temp.day(t, 'Easy Run', 3);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'Running', 1, '25-45 min', 0, 'Easy pace (effort 3-4/10): you can speak in full sentences.');
    d := pg_temp.day(t, 'Run Intervals', 4);
    perform pg_temp.item(d, 1, 'Warm-up Jog', 'Conditioning', 'Running', 1, '10 min', 0, 'Easy.');
    perform pg_temp.item(d, 2, 'Run Intervals', 'Conditioning', 'Running', 6, '2 min', 120, 'Firm effort (7/10), then 2 min easy jog. No sprinting.');
    perform pg_temp.item(d, 3, 'Cool-down Jog', 'Conditioning', 'Running', 1, '10 min', 0, 'Easy.');
    d := pg_temp.day(t, 'Lower B', 5);
    perform pg_temp.item(d, 1, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '4-6', 180);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 120);
    perform pg_temp.item(d, 3, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-20', 45);
    perform pg_temp.item(d, 6, 'Ab Wheel Rollout', 'Core', 'Ab Wheel', 3, '8-12', 60);
    d := pg_temp.day(t, 'Upper B', 6);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '6-10', 120);
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12 each side', 90);
    perform pg_temp.item(d, 5, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '12-20', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 2, '10-15', 60);
    perform pg_temp.item(d, 7, 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-15', 60);

    -- ======================= FULL BODY EXPRESS 50 MIN =======================
    t := pg_temp.tpl('hc3-express-50', 'Full Body Express 50 min - 5 Workouts', 'General Fitness', 'Beginner', 3, 8,
        'Five different 50-minute full-body workouts - rotate them in order, 3 per week. Each one: 5 min warm-up, then 3 pairs done as supersets (A1 + A2, B1 + B2, C1 + C2): 3 rounds of each pair, about 60 s rest after every exercise. Finish with 4 min of core and 6 min of easy bike (you can talk). Stop 1-2 reps before failure.');
    d := pg_temp.day(t, 'Workout 1 - Dumbbells', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '8-12', 60, 'A1 - superset with A2.');
    perform pg_temp.item(d, 2, 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12', 60, 'A2.');
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 60, 'B1 - superset with B2.');
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 60, 'B2.');
    perform pg_temp.item(d, 5, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 60, 'C1 - superset with C2.');
    perform pg_temp.item(d, 6, 'Dumbbell Calf Raise', 'Calves', 'Dumbbell', 3, '12-20', 60, 'C2.');
    perform pg_temp.item(d, 7, 'Plank', 'Core', 'Bodyweight', 3, '30-40 s', 30);
    perform pg_temp.item(d, 8, 'Exercise Bike', 'Conditioning', 'Bike', 1, '6 min', 0, 'Moderate pace - you can talk.');
    d := pg_temp.day(t, 'Workout 2 - Machines', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '10-15', 60, 'A1 - superset with A2.');
    perform pg_temp.item(d, 2, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60, 'A2.');
    perform pg_temp.item(d, 3, 'Machine Chest Press', 'Chest', 'Machine', 3, '8-12', 60, 'B1 - superset with B2.');
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 60, 'B2.');
    perform pg_temp.item(d, 5, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60, 'C1 - superset with C2.');
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '8-12 each side', 60, 'C2 - alternate arms.');
    perform pg_temp.item(d, 7, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '10-15', 30);
    perform pg_temp.item(d, 8, 'Exercise Bike', 'Conditioning', 'Bike', 1, '6 min', 0, 'Moderate pace - you can talk.');
    d := pg_temp.day(t, 'Workout 3 - Barbell & Dumbbells', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '6-10', 60, 'A1 - superset with A2.');
    perform pg_temp.item(d, 2, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '8-12', 60, 'A2.');
    perform pg_temp.item(d, 3, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '6-10', 60, 'B1 - superset with B2.');
    perform pg_temp.item(d, 4, 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12', 60, 'B2.');
    perform pg_temp.item(d, 5, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-10', 60, 'C1 - superset with C2.');
    perform pg_temp.item(d, 6, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60, 'C2.');
    perform pg_temp.item(d, 7, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 30);
    perform pg_temp.item(d, 8, 'Exercise Bike', 'Conditioning', 'Bike', 1, '6 min', 0, 'Moderate pace - you can talk.');
    d := pg_temp.day(t, 'Workout 4 - Single Arm & Leg', 4);
    perform pg_temp.item(d, 1, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '8 each side', 60, 'A1 - superset with A2.');
    perform pg_temp.item(d, 2, 'Face Pull', 'Shoulders', 'Cable', 3, '12-15', 60, 'A2.');
    perform pg_temp.item(d, 3, 'Dumbbell Floor Press', 'Chest', 'Dumbbell', 3, '8-12', 60, 'B1 - superset with B2.');
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8 each side', 60, 'B2.');
    perform pg_temp.item(d, 5, 'Single-Leg Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8 each side', 60, 'C1 - superset with C2.');
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-15', 60, 'C2.');
    perform pg_temp.item(d, 7, 'Side Plank', 'Core', 'Bodyweight', 3, '20-30 s each side', 30);
    perform pg_temp.item(d, 8, 'Exercise Bike', 'Conditioning', 'Bike', 1, '6 min', 0, 'Moderate pace - you can talk.');
    d := pg_temp.day(t, 'Workout 5 - Back Focus', 5);
    perform pg_temp.item(d, 1, 'Hack Squat', 'Legs', 'Machine', 3, '8-12', 60, 'A1 - superset with A2.');
    perform pg_temp.item(d, 2, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60, 'A2.');
    perform pg_temp.item(d, 3, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 60, 'B1 - superset with B2.');
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 60, 'B2.');
    perform pg_temp.item(d, 5, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60, 'C1 - superset with C2.');
    perform pg_temp.item(d, 6, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 60, 'C2.');
    perform pg_temp.item(d, 7, 'Ab Wheel Rollout', 'Core', 'Ab Wheel', 3, '6-10', 30);
    perform pg_temp.item(d, 8, 'Exercise Bike', 'Conditioning', 'Bike', 1, '6 min', 0, 'Moderate pace - you can talk.');

    -- ======================= GLUTES & HAMSTRINGS =======================
    t := pg_temp.tpl('hc3-glutes-hams', 'Glutes & Hamstrings Builder - 2 Days', 'Hypertrophy', 'Intermediate', 2, 8,
        'Two lower-body sessions focused on glutes (including the side of the hips) and hamstrings. Can replace the leg days of another plan or be added to an upper-body plan.' || rules);
    d := pg_temp.day(t, 'Glutes A - Hip Thrust Focus', 1);
    perform pg_temp.item(d, 1, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 4, '8-12', 120);
    perform pg_temp.item(d, 2, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '8-12 each side', 90, 'Lean the torso slightly forward to load the glutes more.');
    perform pg_temp.item(d, 3, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Cable Hip Abduction', 'Glutes', 'Cable', 3, '12-15 each side', 45);
    perform pg_temp.item(d, 6, 'Clamshell', 'Glutes', 'Band', 2, '15-20 each side', 30);
    d := pg_temp.day(t, 'Glutes B - Deadlift Focus', 2);
    perform pg_temp.item(d, 1, 'Sumo Deadlift', 'Posterior Chain', 'Barbell', 3, '6-8', 150);
    perform pg_temp.item(d, 2, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 3, 'Cable Hip Extension', 'Glutes', 'Cable', 3, '12 each side', 45);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Single-Leg Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-10 each side', 60);
    perform pg_temp.item(d, 6, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15-20', 45);

    -- ======================= MOBILITY =======================
    t := pg_temp.tpl('hc3-mobility-flow', 'Mobility Flow - Upper & Lower', 'Mobility', 'Beginner', 2, 6,
        'Two short mobility routines (15-20 min). Use them on rest days, after training or as a warm-up. Move slowly, in a comfortable range, without pain or bouncing.');
    d := pg_temp.day(t, 'Upper Body Mobility', 1);
    perform pg_temp.item(d, 1, 'Doorway Chest Stretch', 'Mobility', 'Bodyweight', 2, '30 s each side', 15);
    perform pg_temp.item(d, 2, 'Shoulder Pass-Through with Stick', 'Mobility', 'Stick', 2, '10', 15);
    perform pg_temp.item(d, 3, 'Thoracic Rotation', 'Mobility', 'Bodyweight', 2, '8 each side', 15, 'On hands and knees, hand behind the head.');
    perform pg_temp.item(d, 4, 'Side-Lying Open Book', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    perform pg_temp.item(d, 5, 'Kneeling Wall Thoracic Rotation', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    perform pg_temp.item(d, 6, 'Cat-Cow', 'Mobility', 'Bodyweight', 2, '10', 15);
    d := pg_temp.day(t, 'Lower Body Mobility', 2);
    perform pg_temp.item(d, 1, 'Band Hamstring Stretch', 'Mobility', 'Band', 2, '30 s each side', 15);
    perform pg_temp.item(d, 2, '90/90 Hip Switch', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    perform pg_temp.item(d, 3, 'Straddle Adductor Stretch', 'Mobility', 'Bodyweight', 2, '30 s', 15);
    perform pg_temp.item(d, 4, 'Lateral Lunge Hip Mobility', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    perform pg_temp.item(d, 5, 'Half-Kneeling Hip Flexor Stretch', 'Mobility', 'Bodyweight', 2, '30 s each side', 15);
    perform pg_temp.item(d, 6, 'Knee-to-Wall Ankle Mobility', 'Mobility', 'Bodyweight', 2, '10 each side', 15);
end;
$$;

-- Check: new templates (should be 13) and all HC templates in the gallery.
select
    (select count(*) from public.workout_templates where trainer_id is null and slug like 'hc3-%') as new_templates,
    (select count(*) from public.workout_templates where trainer_id is null) as hc_templates;
