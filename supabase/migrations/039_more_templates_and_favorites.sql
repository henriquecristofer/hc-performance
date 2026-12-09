-- 039: New HC templates (Ramadan, Padel, 50+, beginner strength, back & knee friendly, deload week)
--      and favourites / hidden templates per coach.
-- Safe to run more than once. Programs already created for clients are copies and do not change.

-- ===========================================================================
-- 1) Favourite and hidden templates (each coach has their own)
-- ===========================================================================
create table if not exists public.coach_template_prefs (
    trainer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
    template_id uuid not null references public.workout_templates(id) on delete cascade,
    favorite boolean not null default false,
    hidden boolean not null default false,
    primary key (trainer_id, template_id)
);
alter table public.coach_template_prefs enable row level security;
drop policy if exists coach_template_prefs_own on public.coach_template_prefs;
create policy coach_template_prefs_own on public.coach_template_prefs
    for all to authenticated
    using (trainer_id = (select auth.uid()))
    with check (trainer_id = (select auth.uid()) and public.is_trainer());

-- ===========================================================================
-- 2) Helpers (temporary, for this script only)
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
                                        p_sets int, p_reps text, p_rest int, p_superset text default null)
returns void language plpgsql as $$
begin
    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, superset_group)
    values (p_day, pg_temp.ex(p_name, p_group, p_equipment), p_position, p_sets, p_reps, p_rest, p_superset);
end;
$$;

delete from public.workout_templates where trainer_id is null and slug like 'hc5-%';

-- ===========================================================================
-- 3) Templates
-- ===========================================================================
do $$
declare t uuid; d uuid;
begin
    -- ======================= RAMADAN =======================
    t := pg_temp.tpl('hc5-ramadan-3x', 'Ramadan - Full Body 3x (40 min)', 'Ramadã - Corpo inteiro 3x (40 min)', 'Ramadan', 'Intermediate', 3, 4,
        'Short sessions to keep strength and muscle while fasting. Best time: 1-2 h after iftar (more energy for heavier sets). Training before iftar is fine if you keep it light and short. About 30% fewer sets than usual: stop 2-3 reps before failure. No hard HIIT while fasting, especially in the heat. Between iftar and suhoor: 2.5-3 L of water, protein at both meals, and protect your sleep.',
        'Treinos curtos para manter força e músculo durante o jejum. Melhor horário: 1-2 h depois do iftar (mais energia para as séries pesadas). Treinar antes do iftar também funciona se for leve e curto. Cerca de 30% menos séries que o normal: pare 2-3 repetições antes da falha. Nada de HIIT forte em jejum, principalmente no calor. Entre o iftar e o suhoor: 2,5-3 L de água, proteína nas duas refeições e cuide do sono.');
    d := pg_temp.day(t, 'Ramadan A - Full Body', 'Ramadã A - Corpo inteiro', 1);
    perform pg_temp.item(d, 1, 'Goblet Squat', 'Legs', 'Dumbbell', 3, '8-10', 90);
    perform pg_temp.item(d, 2, 'Dumbbell Bench Press', 'Chest', 'Dumbbell', 3, '8-10', 90);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 2, '10', 90);
    perform pg_temp.item(d, 5, 'Plank', 'Core', 'Bodyweight', 2, '30 s', 45);
    d := pg_temp.day(t, 'Ramadan B - Full Body', 'Ramadã B - Corpo inteiro', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '10', 90);
    perform pg_temp.item(d, 2, 'Seated Cable Row', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '10', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 2, '12', 60);
    perform pg_temp.item(d, 5, 'Dead Bug', 'Core', 'Bodyweight', 2, '8 each side', 45);
    d := pg_temp.day(t, 'Ramadan C - Full Body', 'Ramadã C - Corpo inteiro', 3);
    perform pg_temp.item(d, 1, 'Dumbbell Reverse Lunge', 'Legs', 'Dumbbell', 2, '8 each side', 90);
    perform pg_temp.item(d, 2, 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 3, '8-10', 90);
    perform pg_temp.item(d, 3, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each side', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Lateral Raise', 'Shoulders', 'Dumbbell', 2, '12-15', 0, 'A');
    perform pg_temp.item(d, 5, 'Hammer Curl', 'Biceps', 'Dumbbell', 2, '10-12', 60, 'A');
    perform pg_temp.item(d, 6, 'Exercise Bike', 'Conditioning', 'Bike', 1, '8 min easy', 0);

    -- ======================= PADEL =======================
    t := pg_temp.tpl('hc5-padel-2x', 'Padel - Strength & Injury Prevention 2x', 'Padel - Força e prevenção de lesões 2x', 'Sport', 'Intermediate', 2, 8,
        'Two gym sessions a week to play better and protect the joints padel loads most: shoulder, elbow, knees and lower back. Do them on non-match days or at least 24 h before playing. Move fast on the jumps and change-of-direction drills, slow and controlled on the strength work. Stop 1-2 reps before failure.',
        'Dois treinos por semana na academia para jogar melhor e proteger as articulações que o padel mais exige: ombro, cotovelo, joelhos e lombar. Faça em dias sem jogo ou pelo menos 24 h antes de jogar. Rápido nos saltos e nas trocas de direção, lento e controlado nos exercícios de força. Pare 1-2 repetições antes da falha.');
    d := pg_temp.day(t, 'Padel A - Legs, Agility & Core', 'Padel A - Pernas, agilidade e core', 1);
    perform pg_temp.item(d, 1, 'Skater Jump', 'Conditioning', 'Bodyweight', 3, '6 each side', 60);
    perform pg_temp.item(d, 2, 'Bulgarian Split Squat', 'Legs', 'Dumbbell', 3, '8 each side', 90);
    perform pg_temp.item(d, 3, 'Lateral Lunge', 'Legs', 'Dumbbell', 3, '8 each side', 60);
    perform pg_temp.item(d, 4, 'Single-Leg Romanian Deadlift', 'Hamstrings', 'Dumbbell', 3, '8 each side', 60);
    perform pg_temp.item(d, 5, 'Lateral Band Walk', 'Glutes', 'Band', 2, '12 steps each side', 0, 'A');
    perform pg_temp.item(d, 6, 'Copenhagen Plank', 'Core', 'Bodyweight', 2, '15-20 s each side', 60, 'A');
    d := pg_temp.day(t, 'Padel B - Upper Body & Shoulder Health', 'Padel B - Superior e saúde do ombro', 2);
    perform pg_temp.item(d, 1, 'Cable Woodchop', 'Core', 'Cable', 3, '10 each side', 60);
    perform pg_temp.item(d, 2, 'One-Arm Dumbbell Row', 'Back', 'Dumbbell', 3, '10 each side', 60);
    perform pg_temp.item(d, 3, 'Push-Up', 'Chest', 'Bodyweight', 3, '8-15', 60);
    perform pg_temp.item(d, 4, 'Face Pull', 'Shoulders', 'Cable', 3, '15', 45);
    perform pg_temp.item(d, 5, 'Band External Rotation', 'Shoulders', 'Band', 3, '15 each side', 45);
    perform pg_temp.item(d, 6, 'Wrist Curl', 'Forearms', 'Dumbbell', 2, '15', 0, 'A');
    perform pg_temp.item(d, 7, 'Reverse Wrist Curl', 'Forearms', 'Dumbbell', 2, '15', 45, 'A');
    perform pg_temp.item(d, 8, 'Pallof Press', 'Core', 'Cable', 2, '10 each side', 45);

    -- ======================= 50+ =======================
    t := pg_temp.tpl('hc5-longevity-50', '50+ Strength & Balance', '50+ Força e equilíbrio', 'Longevity', 'Beginner', 2, 12,
        'Strength, balance and mobility to stay independent and active for many years. Low impact, slow and controlled. Use weights you can lift with good form, leaving 2-3 reps in reserve, and add a little load when it feels easy. Hold onto something for balance at first. For a third day, repeat workout A. With a heart condition, high blood pressure or recent surgery, get medical clearance first.',
        'Força, equilíbrio e mobilidade para continuar independente e ativo por muitos anos. Baixo impacto, movimentos lentos e controlados. Use cargas que você levanta com boa técnica, sobrando 2-3 repetições, e aumente um pouco quando ficar fácil. No equilíbrio, segure em algo no começo. Para um terceiro dia, repita o treino A. Com problema cardíaco, pressão alta ou cirurgia recente, peça liberação médica antes.');
    d := pg_temp.day(t, '50+ A - Strength & Balance', '50+ A - Força e equilíbrio', 1);
    perform pg_temp.item(d, 1, 'Box Squat', 'Legs', 'Bodyweight', 3, '10', 90);
    perform pg_temp.item(d, 2, 'Machine Chest Press', 'Chest', 'Machine', 3, '10', 90);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 4, 'Glute Bridge', 'Glutes', 'Bodyweight', 2, '12', 60);
    perform pg_temp.item(d, 5, 'Single-Leg Balance', 'Balance', 'Bodyweight', 3, '20-30 s each side', 30);
    perform pg_temp.item(d, 6, 'Farmer''s Carry', 'Full Body', 'Dumbbell', 3, '30 m', 60);
    d := pg_temp.day(t, '50+ B - Strength & Mobility', '50+ B - Força e mobilidade', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '10-12', 90);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 3, 'Dumbbell Step-Up', 'Legs', 'Dumbbell', 2, '8 each side', 60);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '10', 60);
    perform pg_temp.item(d, 5, 'Bird Dog', 'Core', 'Bodyweight', 2, '8 each side', 45);
    perform pg_temp.item(d, 6, 'Heel-to-Toe Walk', 'Balance', 'Bodyweight', 3, '10 m', 30);
    perform pg_temp.item(d, 7, 'Thoracic Rotation', 'Mobility', 'Bodyweight', 2, '8 each side', 15);

    -- ======================= BEGINNER STRENGTH =======================
    t := pg_temp.tpl('hc5-strength-beginner', 'Strength Foundations - Beginner 3x', 'Base de força - Iniciante 3x', 'Strength', 'Beginner', 3, 12,
        'Learn the main lifts and get stronger every week. Alternate A and B (e.g. Mon A, Wed B, Fri A, then Mon B...). Warm up with 2-3 lighter sets before the first exercise. When all sets are done with good form, add a little weight next time (about 2.5 kg upper body, 5 kg lower body). If you miss the reps two sessions in a row, lower the weight by 10% and build up again.',
        'Aprenda os exercícios principais e fique mais forte toda semana. Alterne A e B (ex.: seg A, qua B, sex A e na semana seguinte seg B...). Aqueça com 2-3 séries leves antes do primeiro exercício. Quando completar todas as séries com boa técnica, aumente um pouco a carga no próximo treino (cerca de 2,5 kg no superior e 5 kg no inferior). Se não completar as repetições em dois treinos seguidos, baixe a carga 10% e suba de novo.');
    d := pg_temp.day(t, 'Strength A - Squat & Bench', 'Força A - Agachamento e supino', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '5', 150);
    perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 3, '5', 150);
    perform pg_temp.item(d, 3, 'Barbell Row', 'Back', 'Barbell', 3, '8', 120);
    perform pg_temp.item(d, 4, 'Plank', 'Core', 'Bodyweight', 2, '30-45 s', 45);
    d := pg_temp.day(t, 'Strength B - Squat, Press & Deadlift', 'Força B - Agachamento, desenvolvimento e terra', 2);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 3, '5', 150);
    perform pg_temp.item(d, 2, 'Overhead Press', 'Shoulders', 'Barbell', 3, '5', 150);
    perform pg_temp.item(d, 3, 'Deadlift', 'Posterior Chain', 'Barbell', 1, '5', 180);
    perform pg_temp.item(d, 4, 'Lat Pulldown', 'Back', 'Cable', 3, '8-10', 90);
    perform pg_temp.item(d, 5, 'Dead Bug', 'Core', 'Bodyweight', 2, '8 each side', 45);

    -- ======================= BACK & KNEE FRIENDLY =======================
    t := pg_temp.tpl('hc5-joint-friendly', 'Back & Knee Friendly - Full Body 2x', 'Costas e joelhos sensíveis - Corpo inteiro 2x', 'Recovery', 'Beginner', 2, 8,
        'For clients with a sensitive lower back or knees: exercises that are easier on the joints, with a stable position and controlled range. Discomfort during exercise should stay low (up to 3 out of 10) and not be worse the next day; if it is, use a smaller range or lighter weight. With a recent injury, sharp pain or pain going down the leg, get medical clearance first.',
        'Para alunos com lombar ou joelhos sensíveis: exercícios mais leves para as articulações, com posição estável e amplitude controlada. O desconforto durante o exercício deve ficar baixo (até 3 de 10) e não piorar no dia seguinte; se piorar, diminua a amplitude ou a carga. Com lesão recente, dor forte ou dor que desce pela perna, peça liberação médica antes.');
    d := pg_temp.day(t, 'Joint Friendly A', 'Articulações A', 1);
    perform pg_temp.item(d, 1, 'Box Squat', 'Legs', 'Bodyweight', 3, '10', 90);
    perform pg_temp.item(d, 2, 'Glute Bridge', 'Glutes', 'Bodyweight', 3, '12', 60);
    perform pg_temp.item(d, 3, 'Machine Chest Press', 'Chest', 'Machine', 3, '10', 90);
    perform pg_temp.item(d, 4, 'Seated Cable Row', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 5, 'Bird Dog', 'Core', 'Bodyweight', 2, '8 each side', 45);
    perform pg_temp.item(d, 6, 'Side Plank', 'Core', 'Bodyweight', 2, '20 s each side', 45);
    d := pg_temp.day(t, 'Joint Friendly B', 'Articulações B', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 3, '12', 90);
    perform pg_temp.item(d, 2, 'Cable Pull-Through', 'Glutes', 'Cable', 3, '12', 60);
    perform pg_temp.item(d, 3, 'Lat Pulldown', 'Back', 'Cable', 3, '10', 90);
    perform pg_temp.item(d, 4, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '10', 60);
    perform pg_temp.item(d, 5, 'Pallof Press', 'Core', 'Cable', 2, '10 each side', 45);
    perform pg_temp.item(d, 6, 'Exercise Bike', 'Conditioning', 'Bike', 1, '10 min easy', 0);

    -- ======================= DELOAD WEEK =======================
    t := pg_temp.tpl('hc5-deload-week', 'Deload Week - Full Body 2x', 'Semana de deload - Corpo inteiro 2x', 'Recovery', 'Intermediate', 2, 1,
        'One easier week every 6-8 weeks of hard training, or when the client feels tired, sleeps badly or stops progressing. Same movements, about 60% of the usual weights and half the sets: finish each set feeling you could do 4-5 more reps. Then start the next program fresh.',
        'Uma semana mais leve a cada 6-8 semanas de treino pesado, ou quando o aluno está cansado, dormindo mal ou parou de evoluir. Mesmos movimentos, cerca de 60% das cargas de sempre e metade das séries: termine cada série sentindo que faria mais 4-5 repetições. Depois comece o próximo programa descansado.');
    d := pg_temp.day(t, 'Deload A', 'Deload A', 1);
    perform pg_temp.item(d, 1, 'Back Squat', 'Legs', 'Barbell', 2, '5 (light)', 120);
    perform pg_temp.item(d, 2, 'Barbell Bench Press', 'Chest', 'Barbell', 2, '5 (light)', 120);
    perform pg_temp.item(d, 3, 'Seated Cable Row', 'Back', 'Cable', 2, '10', 90);
    perform pg_temp.item(d, 4, 'Dumbbell Romanian Deadlift', 'Hamstrings', 'Dumbbell', 2, '8', 90);
    perform pg_temp.item(d, 5, 'Thoracic Rotation', 'Mobility', 'Bodyweight', 2, '8 each side', 15);
    d := pg_temp.day(t, 'Deload B', 'Deload B', 2);
    perform pg_temp.item(d, 1, 'Leg Press', 'Legs', 'Machine', 2, '10', 90);
    perform pg_temp.item(d, 2, 'Lat Pulldown', 'Back', 'Cable', 2, '10', 90);
    perform pg_temp.item(d, 3, 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 2, '8', 90);
    perform pg_temp.item(d, 4, 'Lying Leg Curl', 'Hamstrings', 'Machine', 2, '10', 60);
    perform pg_temp.item(d, 5, 'Exercise Bike', 'Conditioning', 'Bike', 1, '15 min easy', 0);
end;
$$;

-- Check: should show 6 templates and the favourites table.
select name_pt, goal, days_per_week from public.workout_templates where trainer_id is null and slug like 'hc5-%' order by slug;
select count(*) as favorites_table_ready from information_schema.tables where table_schema = 'public' and table_name = 'coach_template_prefs';
