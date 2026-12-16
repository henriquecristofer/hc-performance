-- 050: Full Body A / B / C - 3 days (intermediate, free weights + machines).
-- Safe to run more than once. Programs already created for clients are copies and do not change.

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

create or replace function pg_temp.day(p_template uuid, p_title text, p_title_pt text, p_position int)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
    insert into public.template_days (template_id, title, title_pt, position)
    values (p_template, p_title, p_title_pt, p_position)
    returning id into v_id;
    return v_id;
end;
$$;

create or replace function pg_temp.item(p_day uuid, p_position int, p_name text, p_group text, p_equipment text,
                                        p_sets int, p_reps text, p_rest int, p_notes text default null)
returns void language plpgsql as $$
begin
    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions)
    values (p_day, pg_temp.ex(p_name, p_group, p_equipment), p_position, p_sets, p_reps, p_rest, p_notes);
end;
$$;

delete from public.workout_templates where trainer_id is null and slug = 'hc9-full-body-abc';

do $$
declare t uuid; d uuid;
begin
    insert into public.workout_templates (trainer_id, slug, name, name_pt, goal, level, days_per_week, duration_weeks, description, description_pt)
    values (null, 'hc9-full-body-abc', 'Full Body A / B / C - 3 Days', 'Corpo Inteiro A / B / C - 3 Dias', 'Hypertrophy', 'Intermediate', 3, 8,
        'Three different full-body workouts a week on non-consecutive days (e.g. Mon A, Wed B, Fri C). Each day trains legs, chest, back, shoulders or arms and core with different exercises, so every muscle is worked 2-3 times a week. Stop 1-2 reps before failure. Rest 2-3 min on deadlift and squat, 90 s on the other big lifts and 60 s on the small ones.',
        'Três treinos de corpo inteiro diferentes por semana, em dias não seguidos (ex.: seg A, qua B, sex C). Cada dia treina pernas, peito, costas, ombros ou braços e abdômen com exercícios diferentes, então cada músculo é treinado 2-3 vezes por semana. Pare 1-2 repetições antes da falha. Descanse 2-3 min no levantamento terra e agachamento, 90 s nos outros exercícios grandes e 60 s nos pequenos.')
    returning id into t;

    d := pg_temp.day(t, 'Full Body A', 'Corpo inteiro A', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '10-12', 150);
    perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Barbell Row', 'Back', 'Barbell', 3, '10-12', 120);
    perform pg_temp.item(d, 4, 'Overhead Press', 'Shoulders', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 45);

    d := pg_temp.day(t, 'Full Body B', 'Corpo inteiro B', 2);
    perform pg_temp.item(d, 1, 'Deadlift', 'Back', 'Barbell', 3, '6-8', 180);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 2, '12-15', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-12', 60);
    perform pg_temp.item(d, 6, 'Hanging Knee Raise', 'Core', 'Bodyweight', 2, '12-15', 45);

    d := pg_temp.day(t, 'Full Body C', 'Corpo inteiro C', 3);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 2, '10-15', 60);
    perform pg_temp.item(d, 5, 'Standing Calf Raise', 'Calves', 'Machine', 2, '12-15', 45);
    perform pg_temp.item(d, 6, 'Hanging Knee Raise', 'Core', 'Bodyweight', 2, '12-15', 45);
end;
$$;

-- Check: 1 template with 3 days and 18 exercises.
select t.name_pt, count(distinct d.id) as dias, count(e.id) as exercicios
from public.workout_templates t
join public.template_days d on d.template_id = t.id
join public.template_exercises e on e.template_day_id = d.id
where t.slug = 'hc9-full-body-abc' group by t.name_pt;
