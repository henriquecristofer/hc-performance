-- 037: Travel templates for clients who have a gym where they are (hotel or local gym).
-- Goal: keep strength and muscle while away with less time and simple equipment.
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

create or replace function pg_temp.tpl(p_slug text, p_name text, p_name_pt text, p_level text, p_days int, p_weeks int, p_description text, p_description_pt text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
    insert into public.workout_templates (trainer_id, slug, name, goal, level, days_per_week, duration_weeks, description, name_pt, description_pt)
    values (null, p_slug, p_name, 'Travel', p_level, p_days, p_weeks, p_description, p_name_pt, p_description_pt)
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
                                        p_sets int, p_reps text, p_rest int, p_superset text default null)
returns void language plpgsql as $$
begin
    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, superset_group)
    values (p_day, pg_temp.ex(p_name, p_group, p_equipment), p_position, p_sets, p_reps, p_rest, p_superset);
end;
$$;

delete from public.workout_templates where trainer_id is null and slug like 'hc4-travel-%';

do $$
declare t uuid; d uuid;
    rules text := ' Keep the weights you normally use and stop 1-2 reps before failure; doing fewer sets is fine, the intensity is what keeps your results. If the gym does not have a machine, use the closest option (e.g. leg press -> goblet squat, lat pulldown -> one-arm row, cable -> dumbbell).';
    rules_pt text := ' Mantenha as cargas que você já usa e pare 1-2 repetições antes da falha; fazer menos séries tudo bem, é a intensidade que mantém o resultado. Se a academia não tiver o aparelho, use a opção mais parecida (ex.: leg press -> agachamento goblet, puxada -> remada unilateral, polia -> halter).';
begin
    -- ======================= 2x MAINTENANCE =======================
    t := pg_temp.tpl('hc4-travel-gym-2x', 'Travel Gym - Maintenance 2x (45 min)', 'Viagem com academia - Manutenção 2x (45 min)', 'Beginner', 2, 4,
        'For short trips or busy weeks: two full-body workouts per week are enough to maintain strength and muscle. Leave at least one day between them.' || rules,
        'Para viagens curtas ou semanas corridas: dois treinos de corpo inteiro por semana são suficientes para manter força e massa muscular. Deixe pelo menos um dia entre eles.' || rules_pt);
    d := pg_temp.day(t, 'Full Body A', 'Corpo inteiro A', 1);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '10-12', 60);
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 2, '30-45 s', 30);
    d := pg_temp.day(t, 'Full Body B', 'Corpo inteiro B', 2);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 2, '12-15', 45, 'A');
    perform pg_temp.item(d, 6, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-12', 45, 'A');
    perform pg_temp.item(d, 7, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 45);
    perform pg_temp.item(d, 8, 'Dead Bug', 'Core', 'Bodyweight', 2, '8 each side', 30);

    -- ======================= 3x FULL BODY =======================
    t := pg_temp.tpl('hc4-travel-gym-3x', 'Travel Gym - Full Body 3x (50 min)', 'Viagem com academia - Corpo inteiro 3x (50 min)', 'Intermediate', 3, 4,
        'Three different full-body workouts for longer trips. Example week: Mon A, Wed B, Fri C. Finish with a short conditioning block if you have time.' || rules,
        'Três treinos de corpo inteiro diferentes para viagens mais longas. Exemplo de semana: seg A, qua B, sex C. Termine com um bloco curto de condicionamento se tiver tempo.' || rules_pt);
    d := pg_temp.day(t, 'Full Body A - Push Focus', 'Corpo inteiro A - Foco empurrar', 1);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '6-10', 120);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12 each side', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45, 'A');
    perform pg_temp.item(d, 6, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 45, 'A');
    d := pg_temp.day(t, 'Full Body B - Pull Focus', 'Corpo inteiro B - Foco puxar', 2);
    perform pg_temp.item(d, 1, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '8 each side', 90);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Machine Chest Press', 'Chest', 'Machine', 2, '10-12', 60);
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-12', 45, 'A');
    perform pg_temp.item(d, 7, 'Plank', 'Core', 'Bodyweight', 2, '30-45 s', 45, 'A');
    d := pg_temp.day(t, 'Full Body C - Legs & Conditioning', 'Corpo inteiro C - Pernas e condicionamento', 3);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 2, '10 each side', 60);
    perform pg_temp.item(d, 5, 'Face Pull', 'Shoulders', 'Cable', 2, '12-15', 45, 'A');
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 45, 'A');
    perform pg_temp.item(d, 7, 'Rowing Machine', 'Conditioning', 'Rower', 4, '250 m', 60);

    -- ======================= 4x UPPER / LOWER =======================
    t := pg_temp.tpl('hc4-travel-gym-ul-4', 'Travel Gym - Upper/Lower 4x (45 min)', 'Viagem com academia - Superior/Inferior 4x (45 min)', 'Intermediate', 4, 4,
        'For clients who train 4-5 times a week at home and want to keep the routine while away. Example week: Mon Upper A, Tue Lower A, Thu Upper B, Fri Lower B.' || rules,
        'Para alunos que treinam 4-5 vezes por semana e querem manter a rotina na viagem. Exemplo de semana: seg Superior A, ter Inferior A, qui Superior B, sex Inferior B.' || rules_pt);
    d := pg_temp.day(t, 'Upper A', 'Superior A', 1);
    perform pg_temp.item(d, 1, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '6-10', 120);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '8-12', 90);
    perform pg_temp.item(d, 5, 'Dumbbell Curl', 'Biceps', 'Dumbbell', 2, '10-12', 45, 'A');
    perform pg_temp.item(d, 6, 'Triceps Rope Pushdown', 'Triceps', 'Cable', 2, '10-15', 45, 'A');
    d := pg_temp.day(t, 'Lower A', 'Inferior A', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 4, '8-12', 120);
    perform pg_temp.item(d, 2, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 2, '8 each side', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Dumbbell Calf Raise', 'Calves', 'Dumbbell', 3, '12-20', 45, 'A');
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 45, 'A');
    d := pg_temp.day(t, 'Upper B', 'Superior B', 3);
    perform pg_temp.item(d, 1, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 90);
    perform pg_temp.item(d, 2, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '8-12 each side', 90);
    perform pg_temp.item(d, 3, 'Machine Chest Press', 'Chest', 'Machine', 2, '10-12', 60);
    perform pg_temp.item(d, 4, 'Face Pull', 'Shoulders', 'Cable', 3, '12-15', 45);
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 45, 'A');
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-12', 45, 'A');
    d := pg_temp.day(t, 'Lower B', 'Inferior B', 4);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Barbell Hip Thrust', 'Glutes', 'Barbell', 3, '8-12', 90);
    perform pg_temp.item(d, 3, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 2, '10 each side', 60);
    perform pg_temp.item(d, 4, 'Seated Leg Curl', 'Hamstrings', 'Machine', 3, '10-15', 60);
    perform pg_temp.item(d, 5, 'Cable Crunch', 'Core', 'Cable', 3, '10-15', 45);
    perform pg_temp.item(d, 6, 'Exercise Bike', 'Conditioning', 'Bike', 1, '10 min', 0);

    -- ======================= SMALL HOTEL GYM 30 MIN =======================
    t := pg_temp.tpl('hc4-travel-hotel-30', 'Hotel Gym - Dumbbells & Treadmill 30 min', 'Academia do hotel - Halteres e esteira 30 min', 'Beginner', 3, 4,
        'For small hotel gyms with only dumbbells, a bench and a treadmill or bike. Each workout: 3 supersets (do the two exercises of the same letter back to back, 3 rounds, rest 60 s after each pair), then 8-10 min of cardio.' || rules,
        'Para academias pequenas de hotel, só com halteres, banco e esteira ou bike. Cada treino: 3 bi-sets (faça os dois exercícios da mesma letra em sequência, 3 voltas, descanse 60 s após cada par) e depois 8-10 min de cardio.' || rules_pt);
    d := pg_temp.day(t, 'Hotel 1 - Full Body', 'Hotel 1 - Corpo inteiro', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '10-15', 0, 'A');
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-12', 60, 'A');
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each side', 0, 'B');
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '10-12', 60, 'B');
    perform pg_temp.item(d, 5, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 3, '10-12', 0, 'C');
    perform pg_temp.item(d, 6, 'Plank', 'Core', 'Bodyweight', 3, '30-45 s', 60, 'C');
    perform pg_temp.item(d, 7, 'Treadmill Incline Walk', 'Conditioning', 'Treadmill', 1, '8-10 min', 0);
    d := pg_temp.day(t, 'Hotel 2 - Legs & Back', 'Hotel 2 - Pernas e costas', 2);
    perform pg_temp.item(d, 1, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 3, '8 each side', 0, 'A');
    perform pg_temp.item(d, 2, 'Push-Up', 'Chest', 'Bodyweight', 3, '8-15', 60, 'A');
    perform pg_temp.item(d, 3, 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 3, '10-12', 0, 'B');
    perform pg_temp.item(d, 4, 'Single-Leg Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8 each side', 60, 'B');
    perform pg_temp.item(d, 5, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 3, '12-15', 0, 'C');
    perform pg_temp.item(d, 6, 'Hammer Curl', 'Biceps', 'Dumbbell', 3, '10-12', 60, 'C');
    perform pg_temp.item(d, 7, 'Treadmill Intervals', 'Conditioning', 'Treadmill', 8, '30 s fast / 60 s walk', 0);
    d := pg_temp.day(t, 'Hotel 3 - Upper & Core', 'Hotel 3 - Superior e abdômen', 3);
    perform pg_temp.item(d, 1, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 3, '10 each side', 0, 'A');
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-12', 60, 'A');
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each side', 0, 'B');
    perform pg_temp.item(d, 4, 'Dumbbell Hip Thrust', 'Glutes', 'Dumbbell', 3, '12-15', 60, 'B');
    perform pg_temp.item(d, 5, 'Overhead Dumbbell Triceps Extension', 'Triceps', 'Dumbbell', 3, '10-15', 0, 'C');
    perform pg_temp.item(d, 6, 'Dead Bug', 'Core', 'Bodyweight', 3, '8 each side', 60, 'C');
    perform pg_temp.item(d, 7, 'Exercise Bike', 'Conditioning', 'Bike', 1, '8-10 min', 0);
end;
$$;

-- Check: should show 4 templates.
select name_pt, days_per_week, (select count(*) from public.template_days d where d.template_id = t.id) as days
from public.workout_templates t where trainer_id is null and slug like 'hc4-travel-%' order by slug;
