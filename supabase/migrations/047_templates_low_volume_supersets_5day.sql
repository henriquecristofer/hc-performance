-- 047: More HC templates: Low Volume 3x (Upper / Lower & Abs / Full), 6-day Superset Split,
--      5-day split for men and 5-day split for women.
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

delete from public.workout_templates where trainer_id is null and slug like 'hc7-%';

do $$
declare t uuid; d uuid;
begin
    -- ======================= LOW VOLUME 3x: UPPER / LOWER & ABS / FULL =======================
    t := pg_temp.tpl('hc7-low-volume-3', 'Low Volume 3x - Upper / Lower & Abs / Full', 'Baixo Volume 3x - Superior / Inferior e Abdômen / Completo', 'Hypertrophy', 'Intermediate', 3, 8,
        'Short, intense sessions for busy clients: only 2 hard sets per exercise, mostly machines. Each set goes close to failure (0-1 reps in reserve) after 1-2 warm-up sets on the first exercise. Rest 2-3 min on the first exercises and 90 s on the rest. 3 days a week (e.g. Mon, Wed, Fri). Add weight or a rep every week.',
        'Treinos curtos e intensos para alunos com pouco tempo: só 2 séries pesadas por exercício, a maioria em máquinas. Cada série vai perto da falha (0-1 repetição de sobra), depois de 1-2 séries de aquecimento no primeiro exercício. Descanse 2-3 min nos primeiros exercícios e 90 s no resto. 3 dias por semana (ex.: Seg, Qua, Sex). Aumente o peso ou uma repetição toda semana.');
    d := pg_temp.day(t, 'Day 1 - Upper Body', 'Dia 1 - Superiores', 1);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 2, '6-8', 150);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 2, '6-8', 150);
    perform pg_temp.item(d, 3, 'Machine Shoulder Press', 'Shoulders', 'Machine', 2, '6-8', 120);
    perform pg_temp.item(d, 4, 'Lever T-Bar Row', 'Back', 'Machine', 2, '8-12', 120, null, 'Chest supported');
    perform pg_temp.item(d, 5, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 2, '8-12', 90);
    perform pg_temp.item(d, 6, 'Dumbbell Preacher Curl', 'Biceps', 'Dumbbell', 2, '8-12', 90);
    perform pg_temp.item(d, 7, 'Cable Lateral Raise', 'Shoulders', 'Cable', 2, '8-12', 90);
    d := pg_temp.day(t, 'Day 2 - Lower Body & Abs', 'Dia 2 - Inferiores e abdômen', 2);
    perform pg_temp.item(d, 1, 'Hack Squat', 'Legs', 'Machine', 2, '6-8', 180);
    perform pg_temp.item(d, 2, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 2, '6-8', 150);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 2, '6-8', 90);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 2, '8-12', 90);
    perform pg_temp.item(d, 5, 'Hip Adduction Machine', 'Legs', 'Machine', 2, '8-12', 90);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 2, '8-12', 60);
    perform pg_temp.item(d, 7, 'Cable Crunch', 'Core', 'Cable', 2, '8-12', 60);
    d := pg_temp.day(t, 'Day 3 - Full Body', 'Dia 3 - Corpo inteiro', 3);
    perform pg_temp.item(d, 1, 'Lever T-Bar Row', 'Back', 'Machine', 2, '6-8', 150, null, 'Chest supported');
    perform pg_temp.item(d, 2, 'Pec Deck', 'Chest', 'Machine', 2, '6-10', 120);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 2, '6-8', 120);
    perform pg_temp.item(d, 4, 'Leg Extension', 'Legs', 'Machine', 2, '8-12', 90);
    perform pg_temp.item(d, 5, 'Machine Shoulder Press', 'Shoulders', 'Machine', 2, '8-12', 90);
    perform pg_temp.item(d, 6, 'Seated Leg Curl', 'Hamstrings', 'Machine', 2, '8-12', 90);
    perform pg_temp.item(d, 7, 'Dumbbell Preacher Curl', 'Biceps', 'Dumbbell', 2, '8-12', 0, 'A');
    perform pg_temp.item(d, 8, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 2, '8-12', 60, 'A');

    -- ======================= SUPERSET SPLIT - 6 DAYS =======================
    t := pg_temp.tpl('hc7-superset-6', 'Superset Split - 6 Days', 'Divisão em Supersets - 6 Dias', 'Hypertrophy', 'Advanced', 6, 6,
        'Six workouts a week, each with 3 supersets of 2 exercises. Same letter = do one set of each exercise back to back, then rest 60-90 s. Do 3 rounds of each superset before moving to the next. Day 1 chest + triceps, day 2 back + biceps, day 3 shoulders, day 4 core, day 5 arms, day 6 legs. Fast and dense: ideal for experienced clients with little time.',
        'Seis treinos por semana, cada um com 3 supersets de 2 exercícios. Mesma letra = faça uma série de cada exercício em sequência e depois descanse 60-90 s. Faça 3 rodadas de cada superset antes de passar para o próximo. Dia 1 peito + tríceps, dia 2 costas + bíceps, dia 3 ombros, dia 4 abdômen, dia 5 braços, dia 6 pernas. Rápido e intenso: ideal para alunos experientes com pouco tempo.');
    d := pg_temp.day(t, 'Day 1 - Chest + Triceps', 'Dia 1 - Peito + tríceps', 1);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 2, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 75, 'A');
    perform pg_temp.item(d, 3, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '10-12', 0, 'B');
    perform pg_temp.item(d, 4, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 3, '10-12', 75, 'B');
    perform pg_temp.item(d, 5, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 0, 'C');
    perform pg_temp.item(d, 6, 'EZ-Bar Skull Crusher', 'Triceps', 'EZ bar', 3, '12-15', 75, 'C');
    d := pg_temp.day(t, 'Day 2 - Back + Biceps', 'Dia 2 - Costas + bíceps', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 0, 'A', 'Wide grip');
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 75, 'A');
    perform pg_temp.item(d, 3, 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12', 0, 'B');
    perform pg_temp.item(d, 4, 'Rope Straight-Arm Pulldown', 'Back', 'Cable', 3, '12-15', 75, 'B');
    perform pg_temp.item(d, 5, 'EZ-Bar Curl', 'Biceps', 'EZ bar', 3, '10-12', 0, 'C');
    perform pg_temp.item(d, 6, 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '10-12', 75, 'C');
    d := pg_temp.day(t, 'Day 3 - Shoulders', 'Dia 3 - Ombros', 3);
    perform pg_temp.item(d, 1, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 2, 'Machine Shoulder Press', 'Shoulders', 'Machine', 3, '10-12', 75, 'A');
    perform pg_temp.item(d, 3, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 0, 'B');
    perform pg_temp.item(d, 4, 'Cable Lateral Raise', 'Shoulders', 'Cable', 3, '12-15', 75, 'B');
    perform pg_temp.item(d, 5, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-15', 0, 'C');
    perform pg_temp.item(d, 6, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '12-15', 75, 'C', 'Bent over');
    d := pg_temp.day(t, 'Day 4 - Core + Abs', 'Dia 4 - Core + abdômen', 4);
    perform pg_temp.item(d, 1, 'Cable Crunch', 'Core', 'Cable', 3, '15', 0, 'A');
    perform pg_temp.item(d, 2, 'Machine Ab Crunch', 'Core', 'Machine', 3, '15', 75, 'A');
    perform pg_temp.item(d, 3, 'Hanging Knee Raise', 'Core', 'Bodyweight', 3, '12-15', 0, 'B');
    perform pg_temp.item(d, 4, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '15', 75, 'B');
    perform pg_temp.item(d, 5, 'Russian Twist', 'Core', 'Medicine ball', 3, '20 (10 each side)', 0, 'C');
    perform pg_temp.item(d, 6, 'Bicycle Crunch', 'Core', 'Bodyweight', 3, '20 (10 each side)', 75, 'C');
    d := pg_temp.day(t, 'Day 5 - Biceps + Triceps', 'Dia 5 - Bíceps + tríceps', 5);
    perform pg_temp.item(d, 1, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 2, 'EZ-Bar Preacher Curl', 'Biceps', 'EZ bar', 3, '10-12', 75, 'A');
    perform pg_temp.item(d, 3, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '12', 0, 'B');
    perform pg_temp.item(d, 4, 'Reverse EZ-Bar Curl', 'Forearms', 'EZ bar', 3, '12', 75, 'B');
    perform pg_temp.item(d, 5, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 3, '10-12', 0, 'C');
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '12-15', 75, 'C');
    d := pg_temp.day(t, 'Day 6 - Legs', 'Dia 6 - Pernas', 6);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90, 'A');
    perform pg_temp.item(d, 3, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '10-12', 0, 'B');
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 90, 'B');
    perform pg_temp.item(d, 5, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '12-15 each side', 0, 'C');
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 3, '12-15', 75, 'C');

    -- ======================= 5-DAY SPLIT - MEN =======================
    t := pg_temp.tpl('hc7-5day-men', '5-Day Split - Men (A-E)', 'Divisão 5 Dias - Masculino (A-E)', 'Hypertrophy', 'Intermediate', 5, 8,
        'Classic 5-day split focused on upper body size: A chest, shoulders and triceps; B back and biceps; C legs (quads); D upper body with different exercises; E hamstrings, glutes and calves. Stop 1-2 reps before failure. Rest 2 min on the first two exercises and 60-90 s on the rest. Add weight when you reach the top of the rep range on all sets.',
        'Divisão clássica de 5 dias com foco em volume de membros superiores: A peito, ombros e tríceps; B costas e bíceps; C pernas (quadríceps); D superiores com outros estímulos; E posteriores, glúteos e panturrilhas. Pare 1-2 repetições antes da falha. Descanse 2 min nos dois primeiros exercícios e 60-90 s no resto. Aumente o peso quando chegar ao topo das repetições em todas as séries.');
    d := pg_temp.day(t, 'A - Chest, Shoulders & Triceps', 'A - Peito, ombros e tríceps', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 60, null, 'Crossover');
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '12-15', 60);
    d := pg_temp.day(t, 'B - Back & Biceps', 'B - Costas e bíceps', 2);
    perform pg_temp.item(d, 1, 'Pull-Up', 'Back', 'Bodyweight', 3, '6-10', 120, null, 'Use the assisted machine if needed');
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90, null, 'Neutral grip');
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12 each side', 90);
    perform pg_temp.item(d, 5, 'Barbell Curl', 'Biceps', 'Barbell', 3, '8-10', 60);
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    d := pg_temp.day(t, 'C - Legs (Quads)', 'C - Pernas (ênfase em quadríceps)', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '8-10', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 4, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 5, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-15', 45);
    d := pg_temp.day(t, 'D - Upper Body (Different Angles)', 'D - Superiores (outros estímulos)', 4);
    perform pg_temp.item(d, 1, 'Incline Machine Chest Press', 'Chest', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Fly', 'Chest', 'Dumbbell', 3, '12-15', 60);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Cable Pullover', 'Back', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 5, 'Cable Lateral Raise', 'Shoulders', 'Cable', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'EZ-Bar Preacher Curl', 'Biceps', 'EZ bar', 3, '10-12', 60);
    d := pg_temp.day(t, 'E - Hamstrings, Glutes & Calves', 'E - Posteriores, glúteos e panturrilhas', 5);
    perform pg_temp.item(d, 1, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 3, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 6, 'Seated Calf Raise', 'Calves', 'Machine', 4, '15-20', 45);

    -- ======================= 5-DAY SPLIT - WOMEN =======================
    t := pg_temp.tpl('hc7-5day-women', '5-Day Split - Women (A-E)', 'Divisão 5 Dias - Feminino (A-E)', 'Hypertrophy', 'Intermediate', 5, 8,
        'Five-day split with lower body and glutes 3 times a week: A glutes and quads; B back, shoulders and biceps; C chest, back and arms; D hamstrings and glutes; E full legs and glutes. Stop 1-2 reps before failure. Rest 2 min on squats, hip thrusts and deadlifts and 60-90 s on the rest. Add weight when you reach the top of the rep range on all sets.',
        'Divisão de 5 dias com pernas e glúteos 3 vezes por semana: A glúteos e quadríceps; B costas, ombros e bíceps; C peito, costas e braços; D posteriores e glúteos; E pernas completas e glúteos. Pare 1-2 repetições antes da falha. Descanse 2 min no agachamento, elevação pélvica e stiff, e 60-90 s no resto. Aumente o peso quando chegar ao topo das repetições em todas as séries.');
    d := pg_temp.day(t, 'A - Glutes & Quads', 'A - Glúteos e quadríceps', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 4, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 5, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15-20', 45);
    perform pg_temp.item(d, 6, 'Split Squat', 'Legs', 'Dumbbell', 3, '10-12 each side', 60, null, 'Holding dumbbells');
    d := pg_temp.day(t, 'B - Back, Shoulders & Biceps', 'B - Costas, ombros e bíceps', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12 each side', 60);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60, null, 'Alternating');
    d := pg_temp.day(t, 'C - Chest, Back & Arms', 'C - Peito, costas e braços', 3);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Seated Machine Row', 'Back', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Pec Deck', 'Chest', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '12-15', 0, 'A');
    perform pg_temp.item(d, 6, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 60, 'A');
    d := pg_temp.day(t, 'D - Hamstrings & Glutes', 'D - Posteriores de coxa e glúteos', 4);
    perform pg_temp.item(d, 1, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 4, '10-12', 120);
    perform pg_temp.item(d, 2, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 3, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 4, '8-12', 120);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 5, 'Cable Kickback', 'Glutes', 'Cable', 3, '12-15 each side', 45);
    perform pg_temp.item(d, 6, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15-20', 45);
    d := pg_temp.day(t, 'E - Full Legs & Glutes', 'E - Pernas completas e glúteos', 5);
    perform pg_temp.item(d, 1, 'Sumo Squat', 'Legs', 'Kettlebell', 3, '10-12', 90, null, 'Kettlebell or dumbbell');
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Cable Kickback', 'Glutes', 'Cable', 3, '12-15 each side', 45);
    perform pg_temp.item(d, 6, 'Seated Calf Raise', 'Calves', 'Machine', 4, '15-20', 45);
end;
$$;

-- Portuguese names for the exercises that are new in this file.
update public.exercises e
set name_pt = v.name_pt
from (values
  ('Hip Adduction Machine', 'Cadeira adutora'),
  ('EZ-Bar Skull Crusher', 'Tríceps testa com barra W'),
  ('EZ-Bar Curl', 'Rosca direta com barra W'),
  ('EZ-Bar Preacher Curl', 'Rosca Scott com barra W'),
  ('Reverse EZ-Bar Curl', 'Rosca inversa com barra W'),
  ('Machine Ab Crunch', 'Abdominal na máquina'),
  ('Hanging Knee Raise', 'Elevação de joelhos na barra'),
  ('Russian Twist', 'Giro russo'),
  ('Bicycle Crunch', 'Abdominal bicicleta'),
  ('Sumo Squat', 'Agachamento sumô')
) as v(name, name_pt)
where e.trainer_id is null and lower(e.name) = lower(v.name) and e.name_pt is null;

-- Check: should list the 4 new templates with their number of days.
select t.slug, t.name_pt, count(d.id) as dias
from public.workout_templates t left join public.template_days d on d.template_id = t.id
where t.slug like 'hc7-%' group by t.slug, t.name_pt order by t.slug;
