-- 048: Quick workouts for clients + 4 more HC templates.
--   * Library (hc8-): Monday-Friday split, Women ABCDE (full), Men ABCD, Women 5 days glute focus.
--   * Quick workouts (hcq-): single sessions grouped by type (Push/Pull/Legs, Upper/Lower, Full body,
--     Arms, Muscle groups, Glutes & legs, Abs, HIIT). Coaches see them in the library too.
--   * quick_workout_options(): the list a client can choose from.
--   * start_quick_workout(day, lang): copies the chosen session into the client's "Quick workouts"
--     program (status 'quick', created once) and returns the program and day to open.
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

-- Reusable sessions (used both in the library plans and in the quick workouts).
create or replace function pg_temp.s_chest_triceps(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '8-12', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Pec Deck', 'Chest', 'Machine', 2, '12-15', 60);
    perform pg_temp.item(d, 4, 'Cable Chest Fly', 'Chest', 'Cable', 2, '12-15', 60, null, 'Crossover');
    perform pg_temp.item(d, 5, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 2, '10-12', 60);
    perform pg_temp.item(d, 7, 'Bench Dip', 'Triceps', 'Bench', 2, '12-15', 60);
end $$;

create or replace function pg_temp.s_back_biceps(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 3, '8-12', 120);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 4, 'Rope Straight-Arm Pulldown', 'Back', 'Cable', 2, '12-15', 60);
    perform pg_temp.item(d, 5, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 60);
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-12 each side', 60, null, 'Alternating');
    perform pg_temp.item(d, 7, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '12-15', 60);
end $$;

create or replace function pg_temp.s_legs_glutes(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '8-12', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 2, '12-15', 60);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '8-12', 120);
    perform pg_temp.item(d, 6, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 7, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-20', 45);
end $$;

create or replace function pg_temp.s_shoulders_abs(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '8-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 60);
    perform pg_temp.item(d, 3, 'Dumbbell Front Raise', 'Shoulders', 'Dumbbell', 2, '12-15', 60);
    perform pg_temp.item(d, 4, 'Rear Delt Fly', 'Shoulders', 'Dumbbell', 3, '12-15', 60, null, 'Bent over');
    perform pg_temp.item(d, 5, 'Dumbbell Shrug', 'Traps', 'Dumbbell', 3, '12-15', 60);
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '30-60 s', 45);
    perform pg_temp.item(d, 7, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '12-20', 45);
end $$;

create or replace function pg_temp.s_full_body(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '8-12', 150);
    perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '8-12', 120);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '10-12', 90);
    perform pg_temp.item(d, 5, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 2, '10-12', 90);
    perform pg_temp.item(d, 6, 'Barbell Curl', 'Biceps', 'Barbell', 2, '10-12', 0, 'A');
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-12', 60, 'A');
    perform pg_temp.item(d, 8, 'Machine Ab Crunch', 'Core', 'Machine', 3, '12-20', 45);
end $$;

create or replace function pg_temp.s_glutes(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Sumo Squat', 'Legs', 'Dumbbell', 4, '15', 90, null, 'Kettlebell or dumbbell');
    perform pg_temp.item(d, 2, 'Hip Thrust Machine', 'Glutes', 'Machine', 4, '20', 90, null, 'Or barbell hip thrust');
    perform pg_temp.item(d, 3, 'Split Squat', 'Legs', 'Dumbbell', 3, '12 each side', 60, null, 'Holding dumbbells');
    perform pg_temp.item(d, 4, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15', 45);
    perform pg_temp.item(d, 5, 'Glute Kickback Machine', 'Glutes', 'Machine', 3, '15 each side', 45, null, 'Or cable kickback');
    perform pg_temp.item(d, 6, 'Back Squat', 'Legs', 'Barbell', 3, '15', 90);
end $$;

create or replace function pg_temp.s_quads(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 4, '15', 120);
    perform pg_temp.item(d, 2, 'Hack Squat', 'Legs', 'Machine', 3, '12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '15', 60);
    perform pg_temp.item(d, 4, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '12 each side', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Walking Lunge', 'Legs', 'Dumbbell', 3, '12 each side', 90);
    perform pg_temp.item(d, 6, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '15', 60);
end $$;

create or replace function pg_temp.s_hams_glutes(d uuid) returns void language plpgsql as $$ begin
    perform pg_temp.item(d, 1, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 4, '15', 90, null, 'Stiff');
    perform pg_temp.item(d, 2, 'Seated Leg Curl', 'Hamstrings', 'Machine', 4, '15', 60);
    perform pg_temp.item(d, 3, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '20', 90);
    perform pg_temp.item(d, 4, 'Sumo Squat', 'Legs', 'Dumbbell', 3, '15', 90);
    perform pg_temp.item(d, 5, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '15', 60);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 4, '20', 45);
end $$;

delete from public.workout_templates where trainer_id is null and (slug like 'hc8-%' or slug like 'hcq-%');

do $$
declare t uuid; d uuid;
begin
    -- ======================= LIBRARY: MONDAY TO FRIDAY =======================
    t := pg_temp.tpl('hc8-mon-fri', 'Monday to Friday Split', 'Divisão Segunda a Sexta', 'Hypertrophy', 'Intermediate', 5, 8,
        'A complete gym week: Monday chest + triceps, Tuesday back + biceps, Wednesday legs + glutes, Thursday shoulders + abs, Friday full body. Stop 1-2 reps before failure. Rest 2 min on the first exercises and 60-90 s on the rest. Weekends off.',
        'Uma semana completa de academia: segunda peito + tríceps, terça costas + bíceps, quarta pernas + glúteos, quinta ombros + abdômen, sexta corpo inteiro. Pare 1-2 repetições antes da falha. Descanse 2 min nos primeiros exercícios e 60-90 s no resto. Fim de semana livre.');
    d := pg_temp.day(t, 'Monday - Chest + Triceps', 'Segunda - Peito + tríceps', 1); perform pg_temp.s_chest_triceps(d);
    d := pg_temp.day(t, 'Tuesday - Back + Biceps', 'Terça - Costas + bíceps', 2); perform pg_temp.s_back_biceps(d);
    d := pg_temp.day(t, 'Wednesday - Legs + Glutes', 'Quarta - Pernas + glúteos', 3); perform pg_temp.s_legs_glutes(d);
    d := pg_temp.day(t, 'Thursday - Shoulders + Abs', 'Quinta - Ombros + abdômen', 4); perform pg_temp.s_shoulders_abs(d);
    d := pg_temp.day(t, 'Friday - Full Body', 'Sexta - Corpo inteiro', 5); perform pg_temp.s_full_body(d);

    -- ======================= LIBRARY: WOMEN ABCDE (FULL) =======================
    t := pg_temp.tpl('hc8-women-abcde-full', 'Women ABCDE - Complete', 'Feminino ABCDE - Completo', 'Hypertrophy', 'Intermediate', 5, 8,
        'Five days with legs and glutes three times a week and the upper body split in two: A quads and calves, B back and biceps, C glutes and hamstrings, D chest, shoulders and triceps, E glutes, legs and abs. Stop 1-2 reps before failure. Rest 2 min on squats and hip thrusts and 60-90 s on the rest.',
        'Cinco dias com pernas e glúteos três vezes por semana e o superior dividido em dois: A quadríceps e panturrilhas, B costas e bíceps, C glúteos e posterior de coxa, D peito, ombros e tríceps, E glúteos, pernas e abdômen. Pare 1-2 repetições antes da falha. Descanse 2 min no agachamento e elevação pélvica e 60-90 s no resto.');
    d := pg_temp.day(t, 'A - Quads & Calves', 'A - Quadríceps e panturrilhas', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '8-10', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 5, 'Hip Adduction Machine', 'Legs', 'Machine', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-15', 45);
    perform pg_temp.item(d, 7, 'Seated Calf Raise', 'Calves', 'Machine', 3, '12-15', 45);
    d := pg_temp.day(t, 'B - Back & Biceps', 'B - Costas e bíceps', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12 each side', 60);
    perform pg_temp.item(d, 4, 'Cable Pullover', 'Back', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 5, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    d := pg_temp.day(t, 'C - Glutes & Hamstrings', 'C - Glúteos e posterior de coxa', 3);
    perform pg_temp.item(d, 1, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 4, '8-12', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 5, 'Cable Kickback', 'Glutes', 'Cable', 3, '12-15 each side', 45);
    perform pg_temp.item(d, 6, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15-20', 45);
    perform pg_temp.item(d, 7, '45° Hip Extension', 'Glutes', 'Bench', 3, '12', 60, null, 'Roman chair');
    d := pg_temp.day(t, 'D - Chest, Shoulders & Triceps', 'D - Peito, ombros e tríceps', 4);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Pec Deck', 'Chest', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 5, 'Dumbbell Front Raise', 'Shoulders', 'Dumbbell', 3, '12', 45);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '10-12', 60);
    d := pg_temp.day(t, 'E - Glutes, Legs & Abs', 'E - Glúteos, pernas e abdômen', 5);
    perform pg_temp.item(d, 1, 'Sumo Squat', 'Legs', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Split Squat', 'Legs', 'Dumbbell', 3, '10 each side', 60, null, 'Holding dumbbells');
    perform pg_temp.item(d, 3, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '12', 90);
    perform pg_temp.item(d, 4, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15-20', 45);
    perform pg_temp.item(d, 5, 'Cable Hip Extension', 'Glutes', 'Cable', 3, '12-15 each side', 45);
    perform pg_temp.item(d, 6, 'Cable Crunch', 'Core', 'Cable', 3, '15', 45);
    perform pg_temp.item(d, 7, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 45);

    -- ======================= LIBRARY: MEN ABCD =======================
    t := pg_temp.tpl('hc8-men-abcd', 'Men ABCD - 4 Days', 'Masculino ABCD - 4 Dias', 'Hypertrophy', 'Intermediate', 4, 8,
        'Four days a week: A chest, shoulders and triceps; B back and biceps; C quads, hamstrings and calves; D shoulders, arms and abs. Good for clients who can train 4 days. Stop 1-2 reps before failure. Rest 2 min on the first exercises and 60-90 s on the rest.',
        'Quatro dias por semana: A peito, ombros e tríceps; B costas e bíceps; C quadríceps, posterior e panturrilhas; D ombros, braços e abdômen. Bom para alunos que treinam 4 dias. Pare 1-2 repetições antes da falha. Descanse 2 min nos primeiros exercícios e 60-90 s no resto.');
    d := pg_temp.day(t, 'A - Chest, Shoulders & Triceps', 'A - Peito, ombros e tríceps', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '8-10', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Cable Chest Fly', 'Chest', 'Cable', 3, '12-15', 60, null, 'Crossover');
    perform pg_temp.item(d, 4, 'Overhead Press', 'Shoulders', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'EZ-Bar Skull Crusher', 'Triceps', 'EZ bar', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60);
    d := pg_temp.day(t, 'B - Back & Biceps', 'B - Costas e bíceps', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '8-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90, null, 'Triangle handle');
    perform pg_temp.item(d, 4, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12 each side', 60);
    perform pg_temp.item(d, 5, 'Cable Pullover', 'Back', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 6, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    d := pg_temp.day(t, 'C - Quads, Hamstrings & Calves', 'C - Quadríceps, posterior e panturrilhas', 3);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '8-10', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Romanian Deadlift', 'Hamstrings', 'Barbell', 3, '10-12', 90, null, 'Stiff');
    perform pg_temp.item(d, 5, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 6, 'Hip Adduction Machine', 'Legs', 'Machine', 3, '12-15', 45);
    perform pg_temp.item(d, 7, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-15', 45);
    d := pg_temp.day(t, 'D - Shoulders, Arms & Abs', 'D - Ombros, braços e abdômen', 4);
    perform pg_temp.item(d, 1, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 3, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-15', 45);
    perform pg_temp.item(d, 4, 'EZ-Bar Preacher Curl', 'Biceps', 'EZ bar', 3, '10-12', 60);
    perform pg_temp.item(d, 5, 'Concentration Curl', 'Biceps', 'Dumbbell', 3, '10-12 each side', 45);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Cable Crunch', 'Core', 'Cable', 3, '15', 45);

    -- ======================= LIBRARY: WOMEN 5 DAYS GLUTE FOCUS =======================
    t := pg_temp.tpl('hc8-women-glutes-5', 'Women 5 Days - Glute Focus', 'Feminino 5 Dias - Foco em Glúteos', 'Hypertrophy', 'Beginner', 5, 8,
        'Higher reps (12-20) and simple exercises, with glutes and legs three times a week: Monday glutes, Tuesday shoulders, chest and triceps, Wednesday quads, Thursday back and biceps, Friday hamstrings, glutes and calves. Rest 60-90 s. Add weight when every set reaches the top of the range.',
        'Mais repetições (12-20) e exercícios simples, com glúteos e pernas três vezes por semana: segunda glúteos, terça ombros, peito e tríceps, quarta quadríceps, quinta costas e bíceps, sexta posteriores, glúteos e panturrilhas. Descanse 60-90 s. Aumente o peso quando todas as séries chegarem ao topo das repetições.');
    d := pg_temp.day(t, 'Monday - Glutes', 'Segunda - Glúteos', 1); perform pg_temp.s_glutes(d);
    d := pg_temp.day(t, 'Tuesday - Shoulders, Chest & Triceps', 'Terça - Ombros, peito e tríceps', 2);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 4, '12', 90);
    perform pg_temp.item(d, 2, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '12', 90);
    perform pg_temp.item(d, 3, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '15', 45);
    perform pg_temp.item(d, 4, 'Triceps Bar Pushdown', 'Triceps', 'Cable', 3, '15', 45);
    perform pg_temp.item(d, 5, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '12', 45);
    perform pg_temp.item(d, 6, 'Pec Deck', 'Chest', 'Machine', 3, '15', 45);
    d := pg_temp.day(t, 'Wednesday - Legs (Quads)', 'Quarta - Pernas (quadríceps)', 3); perform pg_temp.s_quads(d);
    d := pg_temp.day(t, 'Thursday - Back & Biceps', 'Quinta - Costas e bíceps', 4);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '15', 60);
    perform pg_temp.item(d, 3, 'Barbell Row', 'Back', 'Barbell', 3, '12', 90);
    perform pg_temp.item(d, 4, 'Barbell Curl', 'Biceps', 'Barbell', 3, '15', 45);
    perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '12 each side', 45, null, 'Alternating');
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '15', 45);
    d := pg_temp.day(t, 'Friday - Hamstrings, Glutes & Calves', 'Sexta - Posteriores, glúteos e panturrilhas', 5); perform pg_temp.s_hams_glutes(d);

    -- ================================================================================
    -- QUICK WORKOUTS (hcq-): each day is one standalone session the client can pick.
    -- Day titles are unique across all quick workouts.
    -- ================================================================================
    t := pg_temp.tpl('hcq-1-ppl', 'Quick: Push / Pull / Legs', 'Rápido: Empurrar / Puxar / Pernas', 'Hypertrophy', 'Intermediate', 3, 1,
        'Push = chest, shoulders and triceps. Pull = back and biceps. Legs = thighs, glutes and calves.',
        'Empurrar = peito, ombros e tríceps. Puxar = costas e bíceps. Pernas = coxas, glúteos e panturrilhas.');
    d := pg_temp.day(t, 'Push - Chest, Shoulders & Triceps', 'Empurrar - Peito, ombros e tríceps', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '8-12', 120);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Pec Deck', 'Chest', 'Machine', 2, '12-15', 60);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 2, '10-12', 60);
    d := pg_temp.day(t, 'Pull - Back & Biceps', 'Puxar - Costas e bíceps', 2); perform pg_temp.s_back_biceps(d);
    d := pg_temp.day(t, 'Legs - Thighs, Glutes & Calves', 'Pernas - Coxas, glúteos e panturrilhas', 3); perform pg_temp.s_legs_glutes(d);

    t := pg_temp.tpl('hcq-2-upper-lower', 'Quick: Upper / Lower', 'Rápido: Superior / Inferior', 'Hypertrophy', 'Intermediate', 2, 1,
        'Upper = the whole upper body in one session. Lower = legs and glutes.',
        'Superior = todo o tronco e braços num treino só. Inferior = pernas e glúteos.');
    d := pg_temp.day(t, 'Upper Body - Complete', 'Superior - Completo', 1);
    perform pg_temp.item(d, 1, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 6, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 60, 'A');
    d := pg_temp.day(t, 'Lower Body - Complete', 'Inferior - Completo', 2);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 4, '8-10', 150);
    perform pg_temp.item(d, 2, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 120);
    perform pg_temp.item(d, 3, 'Leg Extension', 'Legs', 'Machine', 3, '12-15', 60);
    perform pg_temp.item(d, 4, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-12', 60);
    perform pg_temp.item(d, 6, 'Hip Abduction Machine', 'Glutes', 'Machine', 3, '15', 45);
    perform pg_temp.item(d, 7, 'Standing Calf Raise', 'Calves', 'Machine', 4, '12-15', 45);

    t := pg_temp.tpl('hcq-3-full-body', 'Quick: Full Body', 'Rápido: Corpo Inteiro', 'General Fitness', 'Intermediate', 2, 1,
        'The whole body in one session: free weights or only machines.',
        'O corpo inteiro num treino só: com pesos livres ou só em máquinas.');
    d := pg_temp.day(t, 'Full Body - Free Weights', 'Corpo inteiro - Pesos livres', 1); perform pg_temp.s_full_body(d);
    d := pg_temp.day(t, 'Full Body - Machines', 'Corpo inteiro - Máquinas', 2);
    perform pg_temp.item(d, 1, 'Lever T-Bar Row', 'Back', 'Machine', 2, '8-12', 90, null, 'Chest supported');
    perform pg_temp.item(d, 2, 'Pec Deck', 'Chest', 'Machine', 2, '10-12', 60);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 2, '8-12', 90);
    perform pg_temp.item(d, 4, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 120);
    perform pg_temp.item(d, 5, 'Leg Extension', 'Legs', 'Machine', 2, '12-15', 60);
    perform pg_temp.item(d, 6, 'Machine Shoulder Press', 'Shoulders', 'Machine', 2, '10-12', 60);
    perform pg_temp.item(d, 7, 'Seated Leg Curl', 'Hamstrings', 'Machine', 2, '12-15', 60);
    perform pg_temp.item(d, 8, 'Dumbbell Preacher Curl', 'Biceps', 'Dumbbell', 2, '10-12', 0, 'A');
    perform pg_temp.item(d, 9, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 2, '10-12', 60, 'A');

    t := pg_temp.tpl('hcq-4-arms', 'Quick: Arms', 'Rápido: Braços', 'Hypertrophy', 'Intermediate', 2, 1,
        'Biceps and triceps in supersets, or shoulders and arms. Same letter = one set of each, back to back.',
        'Bíceps e tríceps em supersets, ou ombros e braços. Mesma letra = uma série de cada, em sequência.');
    d := pg_temp.day(t, 'Arms - Biceps + Triceps Supersets', 'Braços - Bíceps + tríceps em supersets', 1);
    perform pg_temp.item(d, 1, 'Barbell Curl', 'Biceps', 'Barbell', 3, '10-12', 0, 'A');
    perform pg_temp.item(d, 2, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 3, '10-12', 75, 'A');
    perform pg_temp.item(d, 3, 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 3, '10-12', 0, 'B');
    perform pg_temp.item(d, 4, 'Overhead Cable Triceps Extension', 'Triceps', 'Cable', 3, '10-12', 75, 'B');
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '12', 0, 'C');
    perform pg_temp.item(d, 6, 'Close-Grip Bench Press', 'Triceps', 'Barbell', 3, '10-12', 75, 'C');
    d := pg_temp.day(t, 'Shoulders & Arms', 'Ombros e braços', 2);
    perform pg_temp.item(d, 1, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 3, 'Reverse Pec Deck', 'Shoulders', 'Machine', 3, '12-15', 45);
    perform pg_temp.item(d, 4, 'EZ-Bar Preacher Curl', 'Biceps', 'EZ bar', 3, '10-12', 60);
    perform pg_temp.item(d, 5, 'Concentration Curl', 'Biceps', 'Dumbbell', 2, '10-12 each side', 45);
    perform pg_temp.item(d, 6, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Triceps Bar Pushdown', 'Triceps', 'Cable', 2, '12-15', 45);

    t := pg_temp.tpl('hcq-5-muscle-groups', 'Quick: By Muscle Group', 'Rápido: Por Grupo Muscular', 'Hypertrophy', 'Intermediate', 3, 1,
        'One or two muscle groups per session, the classic gym split.',
        'Um ou dois grupos musculares por treino, a divisão clássica de academia.');
    d := pg_temp.day(t, 'Chest + Triceps', 'Peito + tríceps', 1); perform pg_temp.s_chest_triceps(d);
    d := pg_temp.day(t, 'Back + Biceps (Variation)', 'Costas + bíceps (variação)', 2);
    perform pg_temp.item(d, 1, 'Lat Pulldown', 'Back', 'Cable', 4, '8-12', 90, null, 'Wide grip');
    perform pg_temp.item(d, 2, 'Barbell Row', 'Back', 'Barbell', 3, '8-10', 120);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12 each side', 60);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '10-12', 90);
    perform pg_temp.item(d, 5, 'Cable Pullover', 'Back', 'Cable', 3, '12-15', 60);
    perform pg_temp.item(d, 6, 'EZ-Bar Preacher Curl', 'Biceps', 'EZ bar', 3, '10-12', 60);
    perform pg_temp.item(d, 7, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60);
    d := pg_temp.day(t, 'Shoulders + Abs', 'Ombros + abdômen', 3); perform pg_temp.s_shoulders_abs(d);

    t := pg_temp.tpl('hcq-6-glutes-legs', 'Quick: Glutes & Legs', 'Rápido: Glúteos e Pernas', 'Hypertrophy', 'Beginner', 3, 1,
        'Glutes, quads or hamstrings: 12-20 reps and 60-90 s rest.',
        'Glúteos, quadríceps ou posteriores: 12-20 repetições e 60-90 s de descanso.');
    d := pg_temp.day(t, 'Glutes', 'Glúteos', 1); perform pg_temp.s_glutes(d);
    d := pg_temp.day(t, 'Legs - Quad Focus', 'Pernas - Foco em quadríceps', 2); perform pg_temp.s_quads(d);
    d := pg_temp.day(t, 'Hamstrings, Glutes & Calves', 'Posteriores, glúteos e panturrilhas', 3); perform pg_temp.s_hams_glutes(d);

    t := pg_temp.tpl('hcq-7-abs', 'Quick: Abs', 'Rápido: Abdômen', 'General Fitness', 'Beginner', 4, 1,
        'Lower abs, upper abs, obliques or the complete core. 10-20 minutes: do it alone or after another workout.',
        'Abdômen inferior, superior, oblíquos ou completo. 10-20 minutos: faça sozinho ou depois de outro treino.');
    d := pg_temp.day(t, 'Abs - Lower', 'Abdômen - Inferior', 1);
    perform pg_temp.item(d, 1, 'Hanging Leg Raise', 'Core', 'Bodyweight', 3, '10-15', 45, null, 'Bend the knees if it is too hard');
    perform pg_temp.item(d, 2, 'Reverse Crunch', 'Core', 'Bodyweight', 3, '15', 45);
    perform pg_temp.item(d, 3, 'Mountain Climber', 'Conditioning', 'Bodyweight', 3, '30 s', 30);
    perform pg_temp.item(d, 4, 'Dragon Flag', 'Core', 'Bench', 3, '5-8', 60, null, 'Advanced. Easier option: lying leg raise');
    d := pg_temp.day(t, 'Abs - Upper', 'Abdômen - Superior', 2);
    perform pg_temp.item(d, 1, 'Decline Dumbbell Crunch', 'Core', 'Dumbbell', 3, '12-15', 45);
    perform pg_temp.item(d, 2, 'Cable Crunch', 'Core', 'Cable', 3, '12-15', 45);
    perform pg_temp.item(d, 3, 'Crunch', 'Core', 'Bodyweight', 3, '15-20', 30);
    perform pg_temp.item(d, 4, 'Plank', 'Core', 'Bodyweight', 3, '30-60 s', 30);
    d := pg_temp.day(t, 'Abs - Obliques', 'Abdômen - Oblíquos', 3);
    perform pg_temp.item(d, 1, 'Russian Twist', 'Core', 'Weight plate', 3, '20 (10 each side)', 45);
    perform pg_temp.item(d, 2, 'Bicycle Crunch', 'Core', 'Bodyweight', 3, '20 (10 each side)', 45);
    perform pg_temp.item(d, 3, 'Side Plank', 'Core', 'Bodyweight', 3, '30 s each side', 30);
    perform pg_temp.item(d, 4, 'Cable Woodchop', 'Core', 'Cable', 3, '12 each side', 45);
    d := pg_temp.day(t, 'Abs - Complete Core', 'Abdômen - Completo', 4);
    perform pg_temp.item(d, 1, 'Cable Crunch', 'Core', 'Cable', 3, '15', 30, 'A');
    perform pg_temp.item(d, 2, 'Hanging Knee Raise', 'Core', 'Bodyweight', 3, '12', 45, 'A');
    perform pg_temp.item(d, 3, 'Russian Twist', 'Core', 'Weight plate', 3, '20 (10 each side)', 30, 'B');
    perform pg_temp.item(d, 4, 'Dead Bug', 'Core', 'Bodyweight', 3, '10 each side', 45, 'B');
    perform pg_temp.item(d, 5, 'Ab Wheel Rollout', 'Core', 'Ab wheel', 3, '8-12', 45);
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '45 s', 30);

    t := pg_temp.tpl('hcq-8-hiit', 'Quick: HIIT & Conditioning', 'Rápido: HIIT e Condicionamento', 'Fat Loss', 'Intermediate', 2, 1,
        'Short and intense. Same letter = one round: do each exercise for the time or reps shown, with no rest, then rest and repeat. "Sets" is the number of rounds.',
        'Curto e intenso. Mesma letra = uma rodada: faça cada exercício pelo tempo ou repetições indicados, sem descanso, depois descanse e repita. "Séries" é o número de rodadas.');
    d := pg_temp.day(t, 'HIIT - No Equipment (20 min)', 'HIIT - Sem equipamento (20 min)', 1);
    perform pg_temp.item(d, 1, 'Jumping Jack', 'Conditioning', 'Bodyweight', 4, '40 s', 0, 'A');
    perform pg_temp.item(d, 2, 'Jump Squat', 'Legs', 'Bodyweight', 4, '40 s', 0, 'A');
    perform pg_temp.item(d, 3, 'Mountain Climber', 'Conditioning', 'Bodyweight', 4, '40 s', 0, 'A');
    perform pg_temp.item(d, 4, 'Skater Jump', 'Conditioning', 'Bodyweight', 4, '40 s', 0, 'A');
    perform pg_temp.item(d, 5, 'High Knees', 'Conditioning', 'Bodyweight', 4, '40 s', 0, 'A');
    perform pg_temp.item(d, 6, 'Burpee', 'Conditioning', 'Bodyweight', 4, '40 s', 90, 'A', 'Rest 20 s between exercises if needed');
    d := pg_temp.day(t, 'Conditioning - Gym Circuit (25 min)', 'Condicionamento - Circuito na academia (25 min)', 2);
    perform pg_temp.item(d, 1, 'Rowing Machine', 'Conditioning', 'Rower', 4, '250 m', 0, 'A');
    perform pg_temp.item(d, 2, 'Kettlebell Swing', 'Full Body', 'Kettlebell', 4, '15', 0, 'A');
    perform pg_temp.item(d, 3, 'Box Jump', 'Legs', 'Box', 4, '10', 0, 'A');
    perform pg_temp.item(d, 4, 'Wall Ball', 'Full Body', 'Medicine ball', 4, '15', 0, 'A');
    perform pg_temp.item(d, 5, 'Farmer''s Carry', 'Full Body', 'Dumbbell', 4, '40 m', 0, 'A');
    perform pg_temp.item(d, 6, 'Assault Bike Sprint', 'Conditioning', 'Air bike', 4, '30 s', 120, 'A');
end;
$$;

-- Portuguese names for the exercises that are new in this file.
update public.exercises e
set name_pt = v.name_pt
from (values
  ('Dumbbell Shrug', 'Encolhimento com halteres'),
  ('Hip Thrust Machine', 'Elevação pélvica na máquina'),
  ('Glute Kickback Machine', 'Glúteo na máquina'),
  ('Concentration Curl', 'Rosca concentrada'),
  ('45° Hip Extension', 'Extensão de quadril no banco 45°'),
  ('Dragon Flag', 'Dragon flag'),
  ('Decline Dumbbell Crunch', 'Abdominal declinado com halter'),
  ('Jumping Jack', 'Polichinelo')
) as v(name, name_pt)
where e.trainer_id is null and lower(e.name) = lower(v.name) and e.name_pt is null;

-- ---------------------------------------------------------------------------
-- Quick workouts for clients
-- ---------------------------------------------------------------------------

-- Everything a signed-in user can pick: quick templates with their sessions and exercises.
create or replace function public.quick_workout_options()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'name', t.name,
        'name_pt', t.name_pt,
        'description', t.description,
        'description_pt', t.description_pt,
        'days', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'id', d.id,
                'title', d.title,
                'title_pt', d.title_pt,
                'exercises', (
                    select coalesce(jsonb_agg(jsonb_build_object(
                        'exercise_id', e.id,
                        'name', e.name,
                        'name_pt', e.name_pt,
                        'sets', te.sets,
                        'reps', te.reps,
                        'superset', te.superset_group
                    ) order by te.position), '[]'::jsonb)
                    from public.template_exercises te
                    join public.exercises e on e.id = te.exercise_id
                    where te.template_day_id = d.id)
            ) order by d.position), '[]'::jsonb)
            from public.template_days d
            where d.template_id = t.id)
    ) order by t.slug), '[]'::jsonb)
    from public.workout_templates t
    where t.trainer_id is null and t.slug like 'hcq-%' and auth.uid() is not null;
$$;

-- Client: copy one quick session into "Quick workouts" and return where to open it.
create or replace function public.start_quick_workout(p_day uuid, p_lang text default 'en')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_user uuid := auth.uid();
    v_coach uuid;
    v_src record;
    v_program uuid;
    v_day uuid;
    v_title text;
    v_pos int;
begin
    if v_user is null then
        raise exception 'Not signed in';
    end if;

    select d.id, d.title, d.title_pt into v_src
    from public.template_days d
    join public.workout_templates t on t.id = d.template_id
    where d.id = p_day and t.trainer_id is null and t.slug like 'hcq-%';
    if not found then
        raise exception 'Workout not found';
    end if;

    select trainer_id into v_coach
    from public.trainer_clients
    where client_id = v_user and status = 'active'
    limit 1;
    if v_coach is null then
        raise exception 'You need an active coach to use quick workouts.';
    end if;

    select id into v_program
    from public.programs
    where client_id = v_user and status = 'quick'
    order by created_at
    limit 1;
    if v_program is null then
        insert into public.programs (trainer_id, client_id, name, status)
        values (v_coach, v_user, case when p_lang = 'pt' then 'Treinos rápidos' else 'Quick workouts' end, 'quick')
        returning id into v_program;
    end if;

    v_title := left(case when p_lang = 'pt' then coalesce(nullif(v_src.title_pt, ''), v_src.title) else v_src.title end, 120);

    select id into v_day from public.workout_days
    where program_id = v_program and title = v_title
    limit 1;

    if v_day is null then
        select coalesce(max(position), 0) + 1 into v_pos from public.workout_days where program_id = v_program;
        insert into public.workout_days (program_id, title, position)
        values (v_program, v_title, v_pos)
        returning id into v_day;

        insert into public.workout_exercises (workout_day_id, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group)
        select v_day, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group
        from public.template_exercises
        where template_day_id = p_day;
    end if;

    return jsonb_build_object('program_id', v_program, 'day_id', v_day);
end;
$$;

revoke all on function public.quick_workout_options() from public, anon;
grant execute on function public.quick_workout_options() to authenticated;
revoke all on function public.start_quick_workout(uuid, text) from public, anon;
grant execute on function public.start_quick_workout(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Check: should list 4 library plans (hc8-) and 8 quick workout groups (hcq-) with their number of days.
select t.slug, t.name_pt, count(d.id) as dias
from public.workout_templates t left join public.template_days d on d.template_id = t.id
where t.slug like 'hc8-%' or t.slug like 'hcq-%' group by t.slug, t.name_pt order by t.slug;
