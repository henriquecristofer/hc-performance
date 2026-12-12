-- 046: New HC templates: Full Body 3x (Upper / Lower / Full), ABCDE split (hypertrophy and fat loss),
--      Powerlifting 5 days, HYROX-style WODs and a no-equipment hybrid block.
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

create or replace function pg_temp.tpl(p_slug text, p_name text, p_name_pt text, p_goal text, p_level text, p_days int, p_weeks int, p_description text, p_description_pt text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
    insert into public.workout_templates (trainer_id, slug, name, goal, level, days_per_week, duration_weeks, description, name_pt, description_pt)
    values (null, p_slug, p_name, p_goal, p_level, p_days, p_weeks, p_description, p_name_pt, p_description_pt)
    returning id into v_id;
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
                                        p_sets int, p_reps text, p_rest int, p_superset text default null, p_notes text default null)
returns void language plpgsql as $$
begin
    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, superset_group, instructions)
    values (p_day, pg_temp.ex(p_name, p_group, p_equipment), p_position, p_sets, p_reps, p_rest, p_superset, p_notes);
end;
$$;

delete from public.workout_templates where trainer_id is null and slug like 'hc6-%';

do $$
declare t uuid; d uuid;
begin
    -- ======================= FULL BODY 3x: UPPER / LOWER / FULL =======================
    t := pg_temp.tpl('hc6-ulf-3', 'Full Body 3x - Upper / Lower / Full', 'Corpo Inteiro 3x - Superior / Inferior / Completo', 'Hypertrophy', 'Intermediate', 3, 8,
        'Strength and muscle in 3 days a week (e.g. Mon, Wed, Fri). Day 1 upper body, day 2 lower body, day 3 the whole body in pairs. Effort: RPE 8, that is 2 reps in reserve at the end of each set. Rest 2-3 min on the big lifts and 60-90 s on the small ones. Same letter = do one set of each, back to back.',
        'Força e músculo em 3 dias por semana (ex.: Seg, Qua, Sex). Dia 1 membros superiores, dia 2 inferiores, dia 3 o corpo inteiro em duplas. Esforço: RPE 8, ou seja, 2 repetições de sobra no fim de cada série. Descanse 2-3 min nos exercícios principais e 60-90 s nos menores. Mesma letra = faça uma série de cada, em sequência.');
    d := pg_temp.day(t, 'Day 1 - Upper Body', 'Dia 1 - Superiores', 1);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10', 120);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '10', 90);
    perform pg_temp.item(d, 4, 'Lever T-Bar Row', 'Back', 'Machine', 3, '10', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Skull Crusher', 'Triceps', 'Dumbbell', 2, '12', 0, 'A');
    perform pg_temp.item(d, 7, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '12', 60, 'A');
    d := pg_temp.day(t, 'Day 2 - Lower Body', 'Dia 2 - Inferiores', 2);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '8-10', 150);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '10', 120);
    perform pg_temp.item(d, 3, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 4, 'Leg Extension', 'Legs', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '12 each side', 90);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 3, '15', 45);
    d := pg_temp.day(t, 'Day 3 - Full Body in Pairs', 'Dia 3 - Corpo inteiro em duplas', 3);
    perform pg_temp.item(d, 1, 'Deadlift', 'Back', 'Barbell', 3, '8', 0, 'A');
    perform pg_temp.item(d, 2, 'Inverted Row', 'Back', 'Bodyweight', 3, '10', 120, 'A');
    perform pg_temp.item(d, 3, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '12', 0, 'B');
    perform pg_temp.item(d, 4, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '10 each side', 90, 'B');
    perform pg_temp.item(d, 5, 'Front Squat', 'Legs', 'Barbell', 3, '8', 0, 'C');
    perform pg_temp.item(d, 6, 'Overhead Press', 'Shoulders', 'Barbell', 3, '8', 90, 'C');
    perform pg_temp.item(d, 7, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '12', 0, 'D');
    perform pg_temp.item(d, 8, 'Plank', 'Core', 'Bodyweight', 3, '40 s', 60, 'D');

    -- ======================= ABCDE - HYPERTROPHY =======================
    t := pg_temp.tpl('hc6-abcde-hyp', 'ABCDE Split - Hypertrophy (5 days)', 'Divisão ABCDE - Hipertrofia (5 dias)', 'Hypertrophy', 'Intermediate', 5, 8,
        'Five workouts a week, one focus per day: A upper body, B quads and glutes, C chest, shoulders and triceps, D back and biceps, E hamstrings, glutes and calves. Moderate weight, 8-12 reps, stop 1-2 reps before failure. Rest 90-120 s on the first exercises and 60 s on the last ones. Add a little weight when you hit the top of the rep range on every set.',
        'Cinco treinos por semana, um foco por dia: A superiores, B quadríceps e glúteos, C peito, ombros e tríceps, D costas e bíceps, E posteriores, glúteos e panturrilhas. Carga moderada, 8-12 repetições, pare 1-2 repetições antes da falha. Descanse 90-120 s nos primeiros exercícios e 60 s nos últimos. Aumente um pouco o peso quando chegar ao topo das repetições em todas as séries.');
    d := pg_temp.day(t, 'A - Upper Body', 'A - Superiores completo', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60);
    perform pg_temp.item(d, 6, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60, 'A');
    d := pg_temp.day(t, 'B - Quads, Glutes & Calves', 'B - Quadríceps, glúteos e panturrilhas', 2);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '8-10', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15', 60);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-15', 45);
    d := pg_temp.day(t, 'C - Chest, Shoulders & Triceps', 'C - Peito, ombros e tríceps', 3);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Overhead Press', 'Shoulders', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 5, 'Cable Lateral Raise', 'Shoulders', 'Cable', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'Dumbbell Skull Crusher', 'Triceps', 'Dumbbell', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 3, '10-12', 60);
    d := pg_temp.day(t, 'D - Back & Biceps', 'D - Costas e bíceps', 4);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '8-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12 each side', 90);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Rope Straight-Arm Pulldown', 'Back', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Preacher Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    d := pg_temp.day(t, 'E - Hamstrings, Glutes & Calves', 'E - Posteriores, glúteos e panturrilhas', 5);
    perform pg_temp.item(d, 1, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 3, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '12', 60);
    perform pg_temp.item(d, 5, 'Cable Kickback', 'Glutes', 'Cable', 3, '12-15 each side', 60);
    perform pg_temp.item(d, 6, 'Seated Calf Raise', 'Calves', 'Machine', 4, '12-15', 45);

    -- ======================= ABCDE - FAT LOSS =======================
    t := pg_temp.tpl('hc6-abcde-fat', 'ABCDE Split - Fat Loss (5 days)', 'Divisão ABCDE - Emagrecimento (5 dias)', 'Fat Loss', 'Beginner', 5, 8,
        'Same weekly split as the hypertrophy version, adapted to burn more: more machines, 12-15 reps, short rests (45-60 s), pairs done back to back and 20 minutes of cardio at the end. Keep a weight that is challenging in the last reps. Walk 8,000+ steps a day and follow the nutrition plan: that is where most of the fat loss comes from.',
        'Mesma divisão da versão de hipertrofia, adaptada para gastar mais: mais máquinas, 12-15 repetições, descansos curtos (45-60 s), duplas em sequência e 20 minutos de cardio no final. Use um peso que fique desafiador nas últimas repetições. Caminhe 8.000+ passos por dia e siga o plano alimentar: é dali que vem a maior parte do emagrecimento.');
    d := pg_temp.day(t, 'A - Upper Body + Cardio', 'A - Superiores + cardio', 1);
    perform pg_temp.item(d, 1, 'Seated Machine Row', 'Back', 'Machine', 3, '12-15', 0, 'A');
    perform pg_temp.item(d, 2, 'Machine Chest Press', 'Chest', 'Machine', 3, '12-15', 60, 'A');
    perform pg_temp.item(d, 3, 'Close-Grip Lat Pulldown', 'Back', 'Cable', 3, '12', 0, 'B');
    perform pg_temp.item(d, 4, 'Machine Shoulder Press', 'Shoulders', 'Machine', 3, '12', 60, 'B');
    perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '12', 0, 'C');
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '15', 45, 'C');
    perform pg_temp.item(d, 7, 'Incline Treadmill Walk', 'Conditioning', 'Treadmill', 1, '20 min', 0);
    d := pg_temp.day(t, 'B - Legs & Glutes + Cardio', 'B - Pernas e glúteos + cardio', 2);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '12-15', 60);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '15', 60);
    perform pg_temp.item(d, 3, 'Reverse Lunge', 'Legs', 'Bodyweight', 3, '10 each side', 0, 'A');
    perform pg_temp.item(d, 4, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '15', 45, 'A');
    perform pg_temp.item(d, 5, 'Leg Extension', 'Legs', 'Machine', 3, '15', 0, 'B');
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 3, '15', 45, 'B');
    perform pg_temp.item(d, 7, 'Exercise Bike', 'Conditioning', 'Bike', 1, '20 min', 0);
    d := pg_temp.day(t, 'C - Chest, Shoulders & Triceps + Cardio', 'C - Peito, ombros e tríceps + cardio', 3);
    perform pg_temp.item(d, 1, 'Incline Machine Chest Press', 'Chest', 'Machine', 3, '12', 60);
    perform pg_temp.item(d, 2, 'Pec Deck', 'Chest', 'Machine', 3, '15', 0, 'A');
    perform pg_temp.item(d, 3, 'Push-Up', 'Chest', 'Bodyweight', 3, '8-12', 60, 'A');
    perform pg_temp.item(d, 4, 'Cable Lateral Raise', 'Shoulders', 'Cable', 3, '15', 0, 'B');
    perform pg_temp.item(d, 5, 'Dumbbell Front Raise', 'Shoulders', 'Dumbbell', 3, '12', 45, 'B');
    perform pg_temp.item(d, 6, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 3, '15', 45);
    perform pg_temp.item(d, 7, 'Incline Treadmill Walk', 'Conditioning', 'Treadmill', 1, '20 min', 0);
    d := pg_temp.day(t, 'D - Back & Biceps + Cardio', 'D - Costas e bíceps + cardio', 4);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '12', 60);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '12', 60);
    perform pg_temp.item(d, 3, 'Single-Arm Cable Pulldown', 'Back', 'Cable', 3, '12 each side', 0, 'A');
    perform pg_temp.item(d, 4, 'Cable Pullover', 'Back', 'Cable', 3, '15', 45, 'A');
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '12', 0, 'B');
    perform pg_temp.item(d, 6, 'Cable Curl', 'Biceps', 'Cable', 3, '15', 45, 'B');
    perform pg_temp.item(d, 7, 'Exercise Bike', 'Conditioning', 'Bike', 1, '20 min', 0);
    d := pg_temp.day(t, 'E - Hamstrings & Glutes + Cardio', 'E - Posteriores e glúteos + cardio', 5);
    perform pg_temp.item(d, 1, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '12', 60);
    perform pg_temp.item(d, 2, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '15', 45);
    perform pg_temp.item(d, 3, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 3, '10 each side', 0, 'A');
    perform pg_temp.item(d, 4, 'Cable Kickback', 'Glutes', 'Cable', 3, '15 each side', 45, 'A');
    perform pg_temp.item(d, 5, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15', 0, 'B');
    perform pg_temp.item(d, 6, 'Seated Calf Raise', 'Calves', 'Machine', 3, '15', 45, 'B');
    perform pg_temp.item(d, 7, 'Incline Treadmill Walk', 'Conditioning', 'Treadmill', 1, '20 min', 0);

    -- ======================= POWERLIFTING 5 DAYS =======================
    t := pg_temp.tpl('hc6-powerlifting-5', 'Powerlifting 5 Days - Max Strength', 'Powerlifting 5 Dias - Força Máxima', 'Strength', 'Advanced', 5, 4,
        '4-week block for squat, bench press and deadlift, then repeat with a little more weight. Main lifts (first exercise of days 1-4): week 1 5x5 at 75% of your 1RM, week 2 5x4 at 80%, week 3 5x3 at 85%, week 4 deload 60-65% (light, perfect technique). Day 5 is speed: 60-70% moving the bar as fast as possible. Rest 3-4 min on the main lifts, 1.5-2 min on the rest. Warm up well and use a spotter or safety bars on squat and bench.',
        'Bloco de 4 semanas para agachamento, supino e levantamento terra; depois repita com um pouco mais de carga. Exercícios principais (o primeiro dos dias 1-4): semana 1 5x5 a 75% do seu 1RM, semana 2 5x4 a 80%, semana 3 5x3 a 85%, semana 4 deload 60-65% (leve, técnica perfeita). O dia 5 é de velocidade: 60-70% movendo a barra o mais rápido possível. Descanse 3-4 min nos principais e 1,5-2 min no resto. Aqueça bem e use ajudante ou barras de segurança no agachamento e no supino.');
    d := pg_temp.day(t, 'Day 1 - Heavy Squat + Lower Body', 'Dia 1 - Agachamento pesado + inferiores', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 5, '3-5', 210, null, 'Main lift: follow the weekly %');
    perform pg_temp.item(d, 2, 'Box Squat', 'Legs', 'Barbell', 3, '3', 150, null, 'Pause 2 s on the box');
    perform pg_temp.item(d, 3, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 4, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '8-10 each side', 90);
    perform pg_temp.item(d, 5, 'Hanging Leg Raise', 'Core', 'Bodyweight', 3, '10-15', 60);
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '30-60 s', 60, null, 'Add a plate on the back when it gets easy');
    d := pg_temp.day(t, 'Day 2 - Heavy Bench + Upper Body', 'Dia 2 - Supino pesado + superiores', 2);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 5, '3-5', 210, null, 'Main lift: follow the weekly %');
    perform pg_temp.item(d, 2, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 4, '5-6', 150);
    perform pg_temp.item(d, 3, 'Overhead Press', 'Shoulders', 'Barbell', 4, '5-8', 120);
    perform pg_temp.item(d, 4, 'Barbell Row', 'Back', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 5, 'Pull-Up', 'Back', 'Bodyweight', 4, '6-10', 120);
    perform pg_temp.item(d, 6, 'Face Pull', 'Shoulders', 'Cable', 3, '12-15', 60);
    d := pg_temp.day(t, 'Day 3 - Deadlift Focus', 'Dia 3 - Foco no terra', 3);
    perform pg_temp.item(d, 1, 'Deadlift', 'Back', 'Barbell', 5, '2-4', 240, null, 'Main lift: follow the weekly %');
    perform pg_temp.item(d, 2, 'Rack Pull', 'Back', 'Barbell', 3, '3-5', 180, null, 'Or paused deadlift (2 s below the knee)');
    perform pg_temp.item(d, 3, 'Front Squat', 'Legs', 'Barbell', 4, '5-6', 150);
    perform pg_temp.item(d, 4, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 5, 'Flat Bench Back Extension', 'Lower Back', 'Bench', 3, '10-15', 60);
    perform pg_temp.item(d, 6, 'Ab Wheel Rollout', 'Core', 'Ab wheel', 3, '8-12', 60);
    d := pg_temp.day(t, 'Day 4 - Volume Bench + Upper Back', 'Dia 4 - Supino volume + costas', 4);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 5, '5', 150, null, 'About 10% lighter than day 2');
    perform pg_temp.item(d, 2, 'Incline Barbell Bench Press', 'Chest', 'Barbell', 4, '6-8', 120);
    perform pg_temp.item(d, 3, 'Parallel Bar Dip', 'Triceps', 'Bodyweight', 3, '6-10', 90, null, 'Add weight when 10 reps get easy');
    perform pg_temp.item(d, 4, 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 4, '8-10', 90);
    perform pg_temp.item(d, 5, 'Lat Pulldown', 'Back', 'Cable', 4, '8-12', 90);
    perform pg_temp.item(d, 6, 'Triceps Bar Pushdown', 'Triceps', 'Cable', 3, '12-15', 60);
    d := pg_temp.day(t, 'Day 5 - Speed Squat + Posterior Chain', 'Dia 5 - Agachamento velocidade + posterior', 5);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 8, '2', 60, null, '60-70% of 1RM, as fast as possible');
    perform pg_temp.item(d, 2, 'Deadlift', 'Back', 'Barbell', 6, '2', 60, null, '60-70% of 1RM, as fast as possible');
    perform pg_temp.item(d, 3, 'Smith Machine Good Morning', 'Hamstrings', 'Smith machine', 4, '6-8', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 5, 'Nordic Hamstring Curl', 'Hamstrings', 'Bodyweight', 3, '6-10', 90);
    perform pg_temp.item(d, 6, 'Farmer''s Carry', 'Full Body', 'Dumbbell', 3, '30-40 m', 90);

    -- ======================= HYROX-STYLE WODs =======================
    t := pg_temp.tpl('hc6-hyrox-wods', 'HYROX-Style WODs - 6 Workouts', 'WODs estilo HYROX - 6 treinos', 'HYROX', 'Intermediate', 3, 2,
        'Six conditioning workouts that mix running with HYROX stations. Do 2-3 a week on non-consecutive days. Same letter = one round: do the exercises in order without stopping; "sets" is the number of rounds. Write down your total time. If you reach the time cap, stop: that is your score. Beginners: half the reps or one round less. Weights (wall ball / kettlebell / carry): men 6 kg / 24 kg / 2x24 kg, women 4 kg / 16 kg / 2x16 kg.',
        'Seis treinos de condicionamento que misturam corrida com estações de HYROX. Faça 2-3 por semana em dias não seguidos. Mesma letra = uma rodada: faça os exercícios na ordem, sem parar; "séries" é o número de rodadas. Anote seu tempo total. Se chegar no tempo limite, pare: esse é o seu resultado. Iniciantes: metade das repetições ou uma rodada a menos. Cargas (wall ball / kettlebell / carregada): homens 6 kg / 24 kg / 2x24 kg, mulheres 4 kg / 16 kg / 2x16 kg.');
    d := pg_temp.day(t, 'WOD 1 - Engine: 5 rounds (cap 60 min)', 'WOD 1 - Motor: 5 rodadas (limite 60 min)', 1);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'None', 5, '1 km', 0, 'A');
    perform pg_temp.item(d, 2, 'Wall Ball', 'Full Body', 'Medicine ball', 5, '25', 0, 'A');
    perform pg_temp.item(d, 3, 'Burpee Broad Jump', 'Conditioning', 'Bodyweight', 5, '15', 0, 'A');
    perform pg_temp.item(d, 4, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 5, '30 steps', 0, 'A');
    perform pg_temp.item(d, 5, 'Kettlebell Swing', 'Full Body', 'Kettlebell', 5, '20', 0, 'A');
    d := pg_temp.day(t, 'WOD 2 - Carry & Run: 4 rounds (cap 50 min)', 'WOD 2 - Carregar e correr: 4 rodadas (limite 50 min)', 2);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'None', 4, '800 m', 0, 'A');
    perform pg_temp.item(d, 2, 'Farmer''s Carry', 'Full Body', 'Dumbbell', 4, '60 m', 0, 'A');
    perform pg_temp.item(d, 3, 'Sandbag Lunge', 'Legs', 'Sandbag', 4, '40 m', 0, 'A');
    perform pg_temp.item(d, 4, 'Kettlebell Swing', 'Full Body', 'Kettlebell', 4, '20', 0, 'A');
    perform pg_temp.item(d, 5, 'Burpee', 'Conditioning', 'Bodyweight', 4, '12', 0, 'A');
    d := pg_temp.day(t, 'WOD 3 - Big Sets: for time (cap 60 min)', 'WOD 3 - Séries grandes: por tempo (limite 60 min)', 3);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'None', 1, '1 km', 0, null, 'Then the next exercise');
    perform pg_temp.item(d, 2, 'Wall Ball', 'Full Body', 'Medicine ball', 1, '75', 0, null, 'Break into small sets if needed');
    perform pg_temp.item(d, 3, 'Easy Run', 'Conditioning', 'None', 1, '1 km', 0);
    perform pg_temp.item(d, 4, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 1, '75 steps', 0);
    perform pg_temp.item(d, 5, 'Easy Run', 'Conditioning', 'None', 1, '1 km', 0);
    perform pg_temp.item(d, 6, 'Burpee', 'Conditioning', 'Bodyweight', 1, '50', 0);
    perform pg_temp.item(d, 7, 'Easy Run', 'Conditioning', 'None', 1, '1 km', 0);
    d := pg_temp.day(t, 'WOD 4 - Descending Ladder (cap 40 min)', 'WOD 4 - Escada descendente (limite 40 min)', 4);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'None', 5, '1000-800-600-400-200 m', 0, 'A', 'Each round the distance goes down');
    perform pg_temp.item(d, 2, 'Goblet Squat', 'Legs', 'Kettlebell', 5, '40-30-20-15-10', 0, 'A');
    perform pg_temp.item(d, 3, 'Burpee', 'Conditioning', 'Bodyweight', 5, '25-20-15-10-5', 0, 'A');
    perform pg_temp.item(d, 4, 'Dumbbell Thruster', 'Full Body', 'Dumbbell', 5, '20-15-12-10-8', 0, 'A');
    d := pg_temp.day(t, 'WOD 5 - Endurance Chipper (cap 55 min)', 'WOD 5 - Chipper de resistência (limite 55 min)', 5);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'None', 1, '800 m', 0, null, 'Run 800 m before every station');
    perform pg_temp.item(d, 2, 'Dumbbell Walking Lunge', 'Legs', 'Bodyweight', 1, '120 steps', 0);
    perform pg_temp.item(d, 3, 'Easy Run', 'Conditioning', 'None', 1, '800 m', 0);
    perform pg_temp.item(d, 4, 'Bodyweight Squat', 'Legs', 'Bodyweight', 1, '100', 0);
    perform pg_temp.item(d, 5, 'Easy Run', 'Conditioning', 'None', 1, '800 m', 0);
    perform pg_temp.item(d, 6, 'Push-Up', 'Chest', 'Bodyweight', 1, '80', 0);
    perform pg_temp.item(d, 7, 'Easy Run', 'Conditioning', 'None', 1, '800 m', 0);
    perform pg_temp.item(d, 8, 'Crunch', 'Core', 'Bodyweight', 1, '80', 0);
    perform pg_temp.item(d, 9, 'Easy Run', 'Conditioning', 'None', 1, '800 m', 0);
    perform pg_temp.item(d, 10, 'Burpee', 'Conditioning', 'Bodyweight', 1, '60', 0);
    d := pg_temp.day(t, 'WOD 6 - No Equipment: 5 rounds (cap 45 min)', 'WOD 6 - Sem equipamento: 5 rodadas (limite 45 min)', 6);
    perform pg_temp.item(d, 1, 'Easy Run', 'Conditioning', 'None', 5, '600 m', 0, 'A');
    perform pg_temp.item(d, 2, 'Burpee', 'Conditioning', 'Bodyweight', 5, '12', 0, 'A');
    perform pg_temp.item(d, 3, 'Push-Up', 'Chest', 'Bodyweight', 5, '15', 0, 'A');
    perform pg_temp.item(d, 4, 'Bodyweight Squat', 'Legs', 'Bodyweight', 5, '25', 0, 'A');
    perform pg_temp.item(d, 5, 'Mountain Climber', 'Conditioning', 'Bodyweight', 5, '30', 0, 'A');
end;
$$;

-- Check: should list the 5 new templates with their number of days.
select t.slug, t.name_pt, count(d.id) as dias
from public.workout_templates t left join public.template_days d on d.template_id = t.id
where t.slug like 'hc6-%' group by t.slug, t.name_pt order by t.slug;
