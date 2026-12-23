-- 052: 47 box class workouts (warm-up + skill/strength + WOD), written from whiteboard photos,
--      in 5 HYROX-library templates: Snatch, Clean & Jerk, Leg strength, Shoulders & handstand, Gymnastics.
-- Safe to run more than once. Programs already created for clients are copies and do not change.

drop table if exists pg_temp.xm;
create temp table xm (name text primary key, pt text, grp text, eq text);
insert into xm values
('Front Squat','Front squat','Legs','Barbell'),
('Back Squat','Agachamento livre (back squat)','Legs','Barbell'),
('Deadlift','Levantamento terra','Back','Barbell'),
('Single-Leg Romanian Deadlift','Stiff unilateral','Hamstrings','Dumbbell'),
('Side Plank','Prancha lateral','Core','Bodyweight'),
('Plank','Prancha frontal','Core','Bodyweight'),
('Run','Corrida','Conditioning','None'),
('Power Clean','Power clean','Full Body','Barbell'),
('Wall Ball','Wall ball','Full Body','Medicine ball'),
('Arnold Press','Desenvolvimento Arnold','Shoulders','Dumbbell'),
('Dumbbell Floor Press','Supino reto no solo','Chest','Dumbbell'),
('Single-Arm Dumbbell Z-Press','Z-press unilateral com halter','Shoulders','Dumbbell'),
('Monster Mountain Climber','Escalador monster','Conditioning','Bodyweight'),
('Handstand Plate','Handstand plate (toques na anilha)','Shoulders','Bodyweight'),
('Overhead Press','Desenvolvimento com barra (shoulder press)','Shoulders','Barbell'),
('Shoulder to Overhead','Shoulder to overhead (STOH)','Full Body','Barbell'),
('Burpee Box Jump Over','Burpee box jump over','Conditioning','Box'),
('Toes to Bar','Toes to bar (T2B)','Core','Pull-up bar'),
('Muscle Clean and Press','Muscle clean + press','Full Body','Barbell'),
('Sumo Deadlift High Pull','Sumo deadlift high pull (SDHP)','Full Body','Barbell'),
('Squat Clean','Squat clean','Full Body','Barbell'),
('Split Jerk','Split jerk','Full Body','Barbell'),
('L-Sit','L-sit na barra','Core','Pull-up bar'),
('Clean and Jerk','Clean and jerk (arremesso)','Full Body','Barbell'),
('Double Under','Double under (DU)','Conditioning','Jump Rope'),
('Single Under','Pular corda simples (SU)','Conditioning','Jump Rope'),
('Press to Wall','Press to wall','Shoulders','Bodyweight'),
('Box Step Over','Box step over','Legs','Box'),
('Wall Walk','Wall walk','Shoulders','Bodyweight'),
('Strict Handstand Push-Up','HSPU estrito','Shoulders','Bodyweight'),
('Assault Bike Sprint','Sprint na bike','Conditioning','Air bike'),
('Handstand Walk','Caminhada em parada de mão (HSW)','Shoulders','Bodyweight'),
('Dumbbell Hang Clean and Jerk','Hang clean and jerk com halter','Full Body','Dumbbell'),
('Deadlift Isometric','Terra isométrico (overcoming)','Back','Barbell'),
('Jump Squat','Agachamento com salto','Legs','Bodyweight'),
('Single-Leg Hip Thrust','Elevação pélvica unilateral','Glutes','Bodyweight'),
('Hang Squat Clean','Hang squat clean','Full Body','Barbell'),
('Cluster','Cluster (squat clean + thruster)','Full Body','Barbell'),
('Power Snatch','Power snatch','Full Body','Barbell'),
('Sots Press','Sots press','Shoulders','Barbell'),
('Overhead Squat','Agachamento overhead (OHS)','Legs','Barbell'),
('Squat Snatch','Squat snatch (arranco)','Full Body','Barbell'),
('Back Rack Lunge','Afundo com barra nas costas','Legs','Barbell'),
('Ring L-Sit','L-sit nas argolas','Core','Rings'),
('Box Dip Hold','Isometria de mergulho na caixa','Triceps','Box'),
('Alternating V-Up','V-up alternado','Core','Bodyweight'),
('Kipping Box Dip','Mergulho na caixa com kipping','Triceps','Box'),
('Box Back Extension','Extensão lombar na caixa','Lower Back','Box'),
('Ring Muscle-Up','Muscle-up nas argolas (RMU)','Back','Rings'),
('Ring Dip','Mergulho nas argolas','Triceps','Rings'),
('Box Jump','Salto na caixa','Legs','Box'),
('Dumbbell Snatch','Snatch com halter','Full Body','Dumbbell'),
('Band Pulldown','Pulldown com elástico','Back','Band'),
('Sit-Up','Abdominal sit-up','Core','Bodyweight'),
('Ground to Overhead','Ground to overhead (GTOH)','Full Body','Barbell'),
('Bar Muscle-Up','Muscle-up na barra (BMU)','Back','Pull-up bar'),
('Dragon Explosion','Dragon explosion','Core','Pull-up bar'),
('Hollow to Arch','Entrada em hollow + arch','Core','Pull-up bar'),
('Box Bar Muscle-Up Drill','Entrada de muscle-up na barra com caixa','Back','Pull-up bar'),
('Ring Row','Remada na argola','Back','Rings'),
('Box Dip','Mergulho na caixa','Triceps','Box'),
('Hollow Rock','Hollow rock','Core','Bodyweight'),
('Burpee Over Line','Burpee sobre a linha','Conditioning','Bodyweight'),
('Kettlebell Swing','Swing com kettlebell','Full Body','Kettlebell'),
('Chest to Bar Pull-Up','Barra chest to bar (C2B)','Back','Pull-up bar'),
('Scapular Pull-Up','Barra escapular','Back','Pull-up bar'),
('Slow Squat','Agachamento lento','Legs','Bodyweight'),
('Strict Pull-Up','Barra fixa estrita','Back','Pull-up bar'),
('Pull-Up','Barra fixa','Back','Bodyweight'),
('Push-Up','Flexão','Chest','Bodyweight'),
('Bodyweight Squat','Agachamento sem peso (air squat)','Legs','Bodyweight'),
('Zercher Squat','Agachamento Zercher','Legs','Barbell'),
('Nordic Hamstring Curl','Flexão nórdica','Hamstrings','Bodyweight'),
('Goblet Walking Lunge','Afundo andando goblet','Legs','Kettlebell'),
('Handstand Push-Up','Flexão em parada de mão (HSPU)','Shoulders','Bodyweight'),
('Side Plank with Hip Abduction','Prancha lateral + abdução','Core','Bodyweight'),
('Strict Toes to Bar','Toes to bar estrito','Core','Pull-up bar'),
('V-Up','V-up','Core','Bodyweight'),
('Floor Back Extension','Extensão lombar no solo','Lower Back','Bodyweight'),
('Clean Pull','Clean pull','Full Body','Barbell'),
('Jerk Balance','Jerk balance','Full Body','Barbell'),
('Hang Clean','Hang clean','Full Body','Barbell'),
('Yielding Lunge Hold','Afundo isométrico (yielding)','Legs','Bodyweight'),
('Russian Twist','Abdominal twist (russian twist)','Core','Kettlebell'),
('Hang Dumbbell Snatch','Hang snatch com halter','Full Body','Dumbbell'),
('Dumbbell Overhead Squat','Agachamento overhead com halter','Legs','Dumbbell'),
('Push-Up Hold','Isometria de flexão','Chest','Bodyweight'),
('Meio Sugado','Meio sugado','Back','Rings'),
('Russian Push-Up','Russian push-up','Chest','Rings'),
('Ring Support Swing','Swing no suporte das argolas','Core','Rings'),
('Devil Press','Devil press','Full Body','Dumbbell'),
('Back Squat Isometric','Agachamento isométrico (overcoming)','Legs','Barbell'),
('Depth Drop Stick','Depth drop (aterrissagem travada)','Legs','Box'),
('Walking Lunge','Afundo andando','Legs','Bodyweight'),
('Snatch Balance','Snatch balance','Full Body','Barbell'),
('Snatch Pull','Snatch pull','Full Body','Barbell'),
('Hang Squat Snatch','Hang squat snatch','Full Body','Barbell'),
('Burpee Over Bar','Burpee sobre a barra (BOB)','Conditioning','Barbell'),
('Plank Shoulder Tap','Prancha com toque no ombro','Core','Bodyweight'),
('Freestanding Handstand Hold','Parada de mão livre','Shoulders','Bodyweight'),
('Handstand Hold','Parada de mão na parede','Shoulders','Bodyweight'),
('Gorilla Row','Remada gorila','Back','Kettlebell'),
('Thruster','Thruster','Full Body','Barbell'),
('Dead Hang','Pendurado na barra (dead hang)','Back','Pull-up bar'),
('Kipping Drill on Box','Neural de kipping na caixa','Back','Pull-up bar'),
('Butterfly Drill on Box','Neural de butterfly na caixa','Back','Pull-up bar'),
('Scapular Butterfly','Butterfly escapular','Back','Pull-up bar'),
('Weighted Strict Pull-Up','Barra estrita com carga','Back','Pull-up bar'),
('Reverse Nordic','Flexão nórdica inversa','Legs','Bodyweight'),
('Good Morning','Good morning','Hamstrings','Barbell'),
('Prone Weighted Angel','Anjo deitado com peso','Shoulders','Plate'),
('Sandbag Over Shoulder','Sandbag sobre o ombro','Full Body','Sandbag'),
('Rope Climb','Subida na corda','Back','Rope'),
('Reverse Lunge','Afundo reverso','Legs','Bodyweight'),
('Dumbbell Overhead Lunge','Afundo com halter acima da cabeça','Legs','Dumbbell'),
('Dumbbell Front Squat','Front squat com halter','Legs','Dumbbell'),
('Kettlebell Deadlift','Terra com kettlebell','Posterior Chain','Kettlebell'),
('Goblet Squat','Agachamento goblet','Legs','Kettlebell'),
('Kettlebell Chop Press','Chop press com kettlebell','Shoulders','Kettlebell'),
('Turkish Get-Up Sit-Up','Sit-up do turkish get-up','Core','Kettlebell'),
('Low Ring Transition','Transição nas argolas baixas','Back','Rings'),
('High Hang Muscle Snatch','Muscle snatch high hang','Full Body','Barbell'),
('Hang Muscle Snatch','Hang muscle snatch','Full Body','Barbell'),
('Low Hang Muscle Snatch','Muscle snatch low hang','Full Body','Barbell'),
('Muscle Snatch','Muscle snatch','Full Body','Barbell'),
('Low Hang Power Snatch','Power snatch low hang','Full Body','Barbell'),
('Hang Power Snatch','Hang power snatch','Full Body','Barbell'),
('Muscle Clean and Jerk','Muscle clean + jerk','Full Body','Barbell'),
('Low Hang Power Clean and Jerk','Power clean and jerk low hang','Full Body','Barbell'),
('Overcoming Press','Desenvolvimento isométrico (overcoming)','Shoulders','Barbell'),
('Shuttle Run','Shuttle run (ida e volta)','Conditioning','None'),
('Z-Press','Z-press','Shoulders','Barbell'),
('Kipping Handstand Push-Up','HSPU kipping','Shoulders','Bodyweight'),
('Dumbbell Hang Clean','Hang clean com halter','Full Body','Dumbbell'),
('Dumbbell Squat','Agachamento com halter','Legs','Dumbbell'),
('Dumbbell Front Rack Lunge','Afundo com halteres no front rack','Legs','Dumbbell'),
('Farmer''s Carry','Farmer walk','Full Body','Kettlebell'),
('Barbell Row','Remada curvada','Back','Barbell'),
('Jumping Jack','Polichinelo','Conditioning','Bodyweight'),
('Single-Arm Ring Row','Remada unilateral na argola','Back','Rings'),
('Strict Chest to Bar','Chest to bar estrito','Back','Pull-up bar'),
('Wheelbarrow Walk','Carrinho de mão','Shoulders','Bodyweight'),
('Box Step-Up','Step up / down na caixa','Legs','Box'),
('Pull-Up Hold','Isometria na barra (queixo acima)','Back','Pull-up bar'),
('Butterfly Pull-Up','Barra butterfly / kipping','Back','Pull-up bar'),
('Pistol Squat','Pistol (agachamento unilateral)','Legs','Bodyweight'),
('Back Extension','Extensão lombar','Lower Back','Bodyweight'),
('Hip Drill with PVC','Quadril no solo + PVC','Core','PVC'),
('Low Bar Muscle-Up Drill','Entrada na barra baixa','Back','Pull-up bar'),
('Medicine Ball Thruster','Thruster com bola','Full Body','Medicine ball'),
('Box Jump Over','Box jump over','Legs','Box'),
('Low Hang Power Clean','Power clean low hang','Full Body','Barbell'),
('Overhead Lunge','Afundo overhead','Legs','Barbell'),
('Ankle Mobility with Kettlebell','Mobilidade de tornozelo com KB','Mobility','Kettlebell'),
('Rowing Machine','Remo','Conditioning','Rower'),
('Snatch Deadlift','Terra com pegada de snatch','Back','Barbell'),
('Hang Snatch','Hang snatch','Full Body','Barbell'),
('Snatch Press','Snatch press','Shoulders','Barbell');

-- Built-in exercise by name: reuse it (and fill a missing Portuguese name) or create it.
create or replace function pg_temp.ex(p_name text)
returns uuid language plpgsql as $$
declare v_id uuid; m record;
begin
    select * into m from xm where name = p_name;
    if not found then raise exception 'Exercise % is not in the list', p_name; end if;
    select id into v_id from public.exercises
    where trainer_id is null and lower(trim(name)) = lower(trim(p_name))
    order by created_at limit 1;
    if v_id is null then
        insert into public.exercises (trainer_id, name, name_pt, muscle_group, equipment)
        values (null, m.name, m.pt, m.grp, m.eq)
        returning id into v_id;
    else
        update public.exercises set name_pt = m.pt where id = v_id and name_pt is null;
    end if;
    return v_id;
end;
$$;

create or replace function pg_temp.tpl(p_slug text, p_name text, p_name_pt text, p_weeks int, p_description text, p_description_pt text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
    insert into public.workout_templates (trainer_id, slug, name, goal, level, days_per_week, duration_weeks, description, name_pt, description_pt)
    values (null, p_slug, p_name, 'CrossFit', 'Intermediate', 5, p_weeks, p_description, p_name_pt, p_description_pt)
    returning id into v_id;
    return v_id;
end;
$$;

-- New class (day) at the end of the template, numbered automatically.
create or replace function pg_temp.dy(p_template uuid, p_title text, p_title_pt text)
returns uuid language plpgsql as $$
declare v_id uuid; v_n int;
begin
    select count(*) + 1 into v_n from public.template_days where template_id = p_template;
    insert into public.template_days (template_id, title, title_pt, position)
    values (p_template, 'Class ' || v_n || ' - ' || p_title, 'Aula ' || v_n || ' - ' || p_title_pt, v_n)
    returning id into v_id;
    return v_id;
end;
$$;

-- New exercise at the end of the day. Same letter = done together as a circuit.
create or replace function pg_temp.it(p_day uuid, p_name text, p_sets int, p_reps text, p_rest int,
                                      p_group text default null, p_notes text default null)
returns void language plpgsql as $$
declare v_pos int;
begin
    select coalesce(max(position), 0) + 1 into v_pos from public.template_exercises where template_day_id = p_day;
    insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, superset_group, instructions)
    values (p_day, pg_temp.ex(p_name), v_pos, p_sets, p_reps, p_rest, p_group, p_notes);
end;
$$;

-- Warm-up circuit (group A), 7 minutes.
create or replace function pg_temp.wu(p_day uuid, p_name text, p_reps text, p_notes text default null)
returns void language plpgsql as $$
declare v_first boolean;
begin
    select not exists (select 1 from public.template_exercises where template_day_id = p_day) into v_first;
    perform pg_temp.it(p_day, p_name, 2, p_reps, 0, 'A',
        case when v_first then concat_ws(' ', 'Aquecimento 7 min: 2-3 voltas leves.', p_notes) else p_notes end);
end;
$$;

delete from public.workout_templates where trainer_id is null and slug like 'hcx-%';

do $$
declare t uuid; d uuid;
    v_en text := ' Each day is one class of about 60 min: 7-min warm-up (A), then skill or strength, then the WOD. Same letter = do those exercises together as a circuit; "sets" = rounds. Loads are men/women: bar and dumbbell in kg, wall ball in lb. Comp = competition, Rx = standard, Int = intermediate, Sc = scaled. % = percentage of your 1RM. Cap = time limit: when it ends, stop. AMRAP = as many rounds as possible; EMOM = every minute on the minute; E2MOM = every 2 minutes. DU = double under, SU = single under, T2B = toes to bar, C2B = chest to bar, HSPU = handstand push-up, HSW = handstand walk, BMU/RMU = bar/ring muscle-up, STOH = shoulder to overhead, GTOH = ground to overhead, BOB = burpee over bar, OHS = overhead squat, C&J = clean and jerk.';
    v_pt text := ' Cada dia é uma aula de cerca de 60 min: aquecimento de 7 min (A), depois técnica ou força e depois o WOD. Mesma letra = faça esses exercícios juntos em circuito; "séries" = voltas. Cargas homens/mulheres: barra e halter em kg, wall ball em lb. Comp = competição, Rx = padrão, Int = intermediário, Sc = adaptado. % = porcentagem do seu 1RM. Cap = tempo limite: quando acabar, pare. AMRAP = máximo de voltas no tempo; EMOM = a cada minuto; E2MOM = a cada 2 minutos. DU = double under, SU = corda simples, T2B = toes to bar, C2B = chest to bar, HSPU = flexão em parada de mão, HSW = caminhada em parada de mão, BMU/RMU = muscle-up na barra/argola, STOH = shoulder to overhead, GTOH = ground to overhead, BOB = burpee sobre a barra, OHS = agachamento overhead, C&J = clean and jerk.';
begin
    -- ======================= 1. SNATCH =======================
    t := pg_temp.tpl('hcx-box-snatch', 'Box WODs - Snatch (Olympic Lifting) - 7 Classes', 'WODs de Box - Snatch (LPO) - 7 aulas', 2,
        'Seven box classes built around the snatch: technique, heavy singles, barbell cycling and a WOD.' || v_en,
        'Sete aulas de box com foco no snatch: técnica, cargas altas, barbell cycling e WOD.' || v_pt);

    d := pg_temp.dy(t, 'Snatch 1RM + 10 rounds for time (cap 10 min)', 'Snatch 1RM + 10 voltas por tempo (cap 10 min)');
    perform pg_temp.wu(d, 'Power Snatch', '5'); perform pg_temp.wu(d, 'Sots Press', '5'); perform pg_temp.wu(d, 'Overhead Squat', '5');
    perform pg_temp.it(d, 'Squat Snatch', 8, '1', 120, null, 'LPO: snatch clássico. Suba a carga até seu 1RM técnico. Cap 15 min.');
    perform pg_temp.it(d, 'Back Rack Lunge', 10, '6', 0, 'B', 'WOD For Time - 10 voltas (cap 10 min). Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Toes to Bar', 10, '6', 0, 'B');

    d := pg_temp.dy(t, 'Snatch EMOM 70-75% + EMOM 12 min', 'Snatch EMOM 70-75% + EMOM 12 min');
    perform pg_temp.wu(d, 'Power Snatch', '5'); perform pg_temp.wu(d, 'Snatch Balance', '5'); perform pg_temp.wu(d, 'Overhead Squat', '5');
    perform pg_temp.it(d, 'Snatch Pull', 6, '2', 0, 'B', 'LPO A: a cada 90 s por 9 min (6 séries) a 70%: 2 snatch pulls + 1 hang squat snatch + 1 OHS.');
    perform pg_temp.it(d, 'Hang Squat Snatch', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Overhead Squat', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Snatch Pull', 4, '2', 0, 'C', 'LPO B: a cada 90 s por 6 min (4 séries) a 75%: 2 snatch pulls + 1 squat snatch + 1 OHS.');
    perform pg_temp.it(d, 'Squat Snatch', 4, '1', 0, 'C');
    perform pg_temp.it(d, 'Overhead Squat', 4, '1', 0, 'C');
    perform pg_temp.it(d, 'Ground to Overhead', 6, '3', 0, 'D', 'WOD EMOM 12 min: minuto ímpar 3 GTOH + 6 burpees sobre a barra; minuto par 3 GTOH + 6 T2B. Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Burpee Over Bar', 6, '6', 0, 'D');
    perform pg_temp.it(d, 'Ground to Overhead', 6, '3', 0, 'D');
    perform pg_temp.it(d, 'Toes to Bar', 6, '6', 0, 'D');

    d := pg_temp.dy(t, 'Snatch EMOM 70-75% + AMRAP 10 min', 'Snatch EMOM 70-75% + AMRAP 10 min');
    perform pg_temp.wu(d, 'Power Snatch', '3'); perform pg_temp.wu(d, 'Snatch Press', '3'); perform pg_temp.wu(d, 'Overhead Squat', '3', 'OHS com 2 s de pausa.');
    perform pg_temp.it(d, 'Snatch Pull', 6, '2', 0, 'B', 'LPO A: a cada 90 s por 9 min (6 séries) a 70%: 2 snatch pulls + 1 squat snatch + 1 OHS.');
    perform pg_temp.it(d, 'Squat Snatch', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Overhead Squat', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Squat Snatch', 4, '1', 0, 'C', 'LPO B: a cada 90 s por 6 min (4 séries) a 75%, com 2 s de pausa na recepção.');
    perform pg_temp.it(d, 'Overhead Squat', 4, '1', 0, 'C');
    perform pg_temp.it(d, 'Squat Snatch', 1, '3', 0, 'D', 'WOD AMRAP 10 min: máximo de voltas.');
    perform pg_temp.it(d, 'Wall Ball', 1, '6', 0, 'D');
    perform pg_temp.it(d, 'Sit-Up', 1, '9', 0, 'D');

    d := pg_temp.dy(t, 'Barbell cycling + chipper for time', 'Barbell cycling + chipper por tempo');
    perform pg_temp.wu(d, 'High Hang Muscle Snatch', '3'); perform pg_temp.wu(d, 'Hang Muscle Snatch', '3'); perform pg_temp.wu(d, 'Low Hang Muscle Snatch', '3');
    perform pg_temp.it(d, 'Muscle Snatch', 5, '5', 0, null, 'Barbell cycling A: EMOM 5 min.');
    perform pg_temp.it(d, 'Low Hang Power Snatch', 9, '3', 35, null, 'Barbell cycling B: 3 reps a 60% a cada 30-40 s (cap 9 min).');
    perform pg_temp.it(d, 'Overhead Squat', 1, '21', 0, null, 'WOD For Time, na ordem: 21-21, 15-15, 9-9. Barra: Rx 50/35, Int 40/25, Sc 20/15 kg.');
    perform pg_temp.it(d, 'Burpee Over Bar', 1, '21', 0);
    perform pg_temp.it(d, 'Hang Power Snatch', 1, '15', 0);
    perform pg_temp.it(d, 'Burpee Over Bar', 1, '15', 0);
    perform pg_temp.it(d, 'Hang Squat Snatch', 1, '9', 0);
    perform pg_temp.it(d, 'Burpee Over Bar', 1, '9', 0);

    d := pg_temp.dy(t, 'Barbell cycling + DB 30-20-10 for time (cap 10 min)', 'Barbell cycling + 30-20-10 com halter (cap 10 min)');
    perform pg_temp.wu(d, 'High Hang Muscle Snatch', '3'); perform pg_temp.wu(d, 'Hang Muscle Snatch', '3'); perform pg_temp.wu(d, 'Low Hang Muscle Snatch', '3');
    perform pg_temp.it(d, 'Muscle Snatch', 5, '3-5', 0, null, 'LPO barbell cycling: EMOM 5 min.');
    perform pg_temp.it(d, 'Low Hang Power Snatch', 9, '3-5', 35, null, 'Construção de barbell cycling: descanso 30-40 s (cap 9 min).');
    perform pg_temp.it(d, 'Dumbbell Hang Clean and Jerk', 3, '30-20-10', 0, 'B', 'WOD For Time (cap 10 min): 30-20-10 com 2 halteres. Halter: Rx 20/16, Int 16/12, Sc 10/8 kg.');
    perform pg_temp.it(d, 'Toes to Bar', 3, '30-20-10', 0, 'B');

    d := pg_temp.dy(t, 'Snatch balance + 5 rounds for time (cap 20 min)', 'Snatch balance + 5 voltas por tempo (cap 20 min)');
    perform pg_temp.wu(d, 'Muscle Snatch', '3'); perform pg_temp.wu(d, 'Snatch Press', '3'); perform pg_temp.wu(d, 'Overhead Squat', '3');
    perform pg_temp.it(d, 'Snatch Balance', 8, '2', 90, null, 'LPO: snatch balance com progressão de carga (cap 10 min).');
    perform pg_temp.it(d, 'Squat Snatch', 5, '10', 0, 'B', 'WOD For Time - 5 voltas (cap 20 min). Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Box Jump', 5, '20', 0, 'B', 'Desça da caixa com passo.');
    perform pg_temp.it(d, 'Burpee Over Bar', 5, '20', 0, 'B');

    d := pg_temp.dy(t, 'Hang squat snatch max + For Time A/B', 'Hang squat snatch máximo + For Time A/B');
    perform pg_temp.wu(d, 'Snatch Deadlift', '5'); perform pg_temp.wu(d, 'Hang Squat Snatch', '5'); perform pg_temp.wu(d, 'Overhead Squat', '5');
    perform pg_temp.it(d, 'Hang Squat Snatch', 8, '1', 120, null, 'LPO: construção de carga até seu máximo técnico (cap 12 min).');
    perform pg_temp.it(d, 'Hang Snatch', 1, '30', 0, null, 'WOD For Time - parte A, na ordem. Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Handstand Push-Up', 1, '40', 0);
    perform pg_temp.it(d, 'Pistol Squat', 1, '50', 0);
    perform pg_temp.it(d, 'Double Under', 1, '300', 0, null, 'Cada vez que parar ou trocar DU por SU: +5 reps em cada exercício da parte B.');
    perform pg_temp.it(d, 'Pistol Squat', 1, '50', 0, null, 'Parte B, na ordem.');
    perform pg_temp.it(d, 'Handstand Push-Up', 1, '40', 0);
    perform pg_temp.it(d, 'Hang Snatch', 1, '30', 0);

    -- ======================= 2. CLEAN & JERK =======================
    t := pg_temp.tpl('hcx-box-clean-jerk', 'Box WODs - Clean & Jerk (Olympic Lifting) - 6 Classes', 'WODs de Box - Clean & Jerk (LPO) - 6 aulas', 2,
        'Six box classes built around the clean and jerk: technique, heavy singles, barbell cycling and a WOD.' || v_en,
        'Seis aulas de box com foco no clean and jerk: técnica, cargas altas, barbell cycling e WOD.' || v_pt);

    d := pg_temp.dy(t, 'C&J technical max + Grace (cap 6 min)', 'C&J máximo técnico + Grace (cap 6 min)');
    perform pg_temp.wu(d, 'Squat Clean', '3'); perform pg_temp.wu(d, 'Split Jerk', '2'); perform pg_temp.wu(d, 'L-Sit', '20 s'); perform pg_temp.wu(d, 'Run', '100 m');
    perform pg_temp.it(d, 'Clean and Jerk', 6, '1', 120, null, 'LPO: clean and jerk clássico. Suba a carga até seu máximo com boa técnica. Cap 15 min.');
    perform pg_temp.it(d, 'Clean and Jerk', 1, '30', 0, null, 'WOD For Time - GRACE (cap 6 min): 30 clean and jerks. Carga definida pelo coach.');
    perform pg_temp.it(d, 'Double Under', 1, 'max', 0, null, 'No tempo que sobrar até o cap: máximo de double unders.');
    perform pg_temp.it(d, 'Clean and Jerk', 1, '5', 0, 'B', 'Iniciantes, no lugar da Grace: AMRAP 6 min.');
    perform pg_temp.it(d, 'Single Under', 1, '30', 0, 'B');

    d := pg_temp.dy(t, 'C&J EMOM 70-75% + 4 rounds for time (cap 13 min)', 'C&J EMOM 70-75% + 4 voltas por tempo (cap 13 min)');
    perform pg_temp.wu(d, 'Clean Pull', '3'); perform pg_temp.wu(d, 'Front Squat', '3'); perform pg_temp.wu(d, 'Jerk Balance', '3 + 3');
    perform pg_temp.it(d, 'Clean Pull', 6, '2', 0, 'B', 'LPO A: a cada 90 s por 9 min (6 séries) a 70%: 2 clean pulls + 1 hang squat clean + 1 split jerk.');
    perform pg_temp.it(d, 'Hang Squat Clean', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Split Jerk', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Clean Pull', 4, '1', 0, 'C', 'LPO B: a cada 90 s por 6 min (4 séries) a 75%: 1 clean pull + 1 squat clean + 1 split jerk.');
    perform pg_temp.it(d, 'Squat Clean', 4, '1', 0, 'C');
    perform pg_temp.it(d, 'Split Jerk', 4, '1', 0, 'C');
    perform pg_temp.it(d, 'Hang Clean', 4, '10', 0, 'D', 'WOD For Time - 4 voltas (cap 13 min). Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Run', 4, '400 m', 0, 'D');

    d := pg_temp.dy(t, 'C&J EMOM 75-80% + AMRAP 12 min', 'C&J EMOM 75-80% + AMRAP 12 min');
    perform pg_temp.wu(d, 'Clean Pull', '3'); perform pg_temp.wu(d, 'Front Squat', '3'); perform pg_temp.wu(d, 'Split Jerk', '3 + 3');
    perform pg_temp.it(d, 'Clean Pull', 9, '2', 0, 'B', 'LPO A: EMOM 9 min a 75%: 2 clean pulls + 1 hang squat clean + 1 split jerk.');
    perform pg_temp.it(d, 'Hang Squat Clean', 9, '1', 0, 'B');
    perform pg_temp.it(d, 'Split Jerk', 9, '1', 0, 'B');
    perform pg_temp.it(d, 'Squat Clean', 6, '1', 0, 'C', 'LPO B: EMOM 6 min a 80% ou mais.');
    perform pg_temp.it(d, 'Split Jerk', 6, '1', 0, 'C');
    perform pg_temp.it(d, 'Squat Clean', 1, '6', 0, 'D', 'WOD AMRAP 12 min. Barra: Comp 70/55, Rx 60/45, Int 50/35 kg com DU; Sc 40/25 kg com SU.');
    perform pg_temp.it(d, 'Double Under', 1, '65', 0, 'D');

    d := pg_temp.dy(t, 'Barbell cycling + For Time: wall balls (cap 13 min)', 'Barbell cycling + For Time: wall balls (cap 13 min)');
    perform pg_temp.wu(d, 'Muscle Clean and Press', '3', 'Primeiro 3 do high hang, depois 3 do hang.'); perform pg_temp.wu(d, 'Muscle Clean and Press', '3'); perform pg_temp.wu(d, 'Scapular Pull-Up', '10');
    perform pg_temp.it(d, 'Muscle Clean and Jerk', 5, '5', 0, null, 'Barbell cycling A: EMOM 5 min.');
    perform pg_temp.it(d, 'Low Hang Power Clean and Jerk', 9, '3', 35, null, 'Barbell cycling B: 3 reps, descanso 30-40 s (cap 9 min).');
    perform pg_temp.it(d, 'Wall Ball', 1, '30', 0, null, 'WOD For Time (cap 13 min). Buy-in: 30 wall balls.');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 3, '15', 0, 'B', '3 voltas.');
    perform pg_temp.it(d, 'Ground to Overhead', 3, '9', 0, 'B');
    perform pg_temp.it(d, 'Wall Ball', 1, '30', 0, null, 'Pay-out: 30 wall balls e pare o tempo.');

    d := pg_temp.dy(t, 'Split jerk technique + partner 20 rounds (cap 24 min)', 'Técnica de split jerk + 20 voltas em dupla (cap 24 min)');
    perform pg_temp.wu(d, 'Push-Up Hold', '10 s'); perform pg_temp.wu(d, 'Back Extension', '15'); perform pg_temp.wu(d, 'Overhead Press', '5');
    perform pg_temp.it(d, 'Split Jerk', 6, '2-3', 90, null, 'LPO: técnica de split jerk, carga leve a moderada (cap 10 min).');
    perform pg_temp.it(d, 'Hang Clean', 20, '3', 0, 'B', 'WOD em duplas - For Time, 20 voltas divididas entre os dois (cap 24 min).');
    perform pg_temp.it(d, 'Front Squat', 20, '3', 0, 'B');
    perform pg_temp.it(d, 'Shoulder to Overhead', 20, '3', 0, 'B');
    perform pg_temp.it(d, 'Wall Ball', 20, '10', 0, 'B');

    d := pg_temp.dy(t, 'C&J build to 80% + 4 rounds for time (cap 12 min)', 'C&J até 80% + 4 voltas por tempo (cap 12 min)');
    perform pg_temp.wu(d, 'Low Hang Power Clean', '3'); perform pg_temp.wu(d, 'Front Squat', '3'); perform pg_temp.wu(d, 'Split Jerk', '3'); perform pg_temp.wu(d, 'Meio Sugado', '5');
    perform pg_temp.it(d, 'Clean Pull', 6, '2', 0, 'B', 'LPO A: 8 min construindo carga até 80%: 2 clean pulls + 1 squat clean + 1 split jerk.');
    perform pg_temp.it(d, 'Squat Clean', 6, '1', 0, 'B');
    perform pg_temp.it(d, 'Split Jerk', 6, '1', 60, 'B');
    perform pg_temp.it(d, 'Clean and Jerk', 6, '3-5', 0, null, 'LPO B: EMOM 6 min (barbell cycling).');
    perform pg_temp.it(d, 'Burpee Over Bar', 4, '10', 0, 'C', 'WOD For Time - 4 voltas (cap 12 min). Descanso 1:1: descanse o mesmo tempo que levou na volta.');
    perform pg_temp.it(d, 'Ground to Overhead', 4, '5', 0, 'C');
    perform pg_temp.it(d, 'Overhead Lunge', 4, '10', 0, 'C');

    -- ======================= 3. LEG STRENGTH =======================
    t := pg_temp.tpl('hcx-box-legs', 'Box WODs - Leg Strength (Squat & Deadlift) - 14 Classes', 'WODs de Box - Força de pernas (agachamento e terra) - 14 aulas', 3,
        'Fourteen box classes with front squat, back squat or deadlift work (percentages and max days), each followed by a WOD.' || v_en,
        'Catorze aulas de box com front squat, back squat ou levantamento terra (porcentagens e dias de máximo), cada uma seguida de um WOD.' || v_pt);

    d := pg_temp.dy(t, 'Front Squat 65-70% + For Time with runs (cap 15 min)', 'Front Squat 65-70% + For Time com corrida (cap 15 min)');
    perform pg_temp.wu(d, 'Front Squat', '5'); perform pg_temp.wu(d, 'Single-Leg Romanian Deadlift', '5 + 5', 'Stiff unilateral com barra.'); perform pg_temp.wu(d, 'Side Plank', '20 s');
    perform pg_temp.it(d, 'Front Squat', 4, '6', 120, null, 'Força (cap 15 min): 2x6 a 65% + 2x6 a 70% do 1RM.');
    perform pg_temp.it(d, 'Run', 1, '400 m', 0, null, 'WOD For Time (cap 15 min). Buy-in: corra 400 m.');
    perform pg_temp.it(d, 'Power Clean', 3, '10', 0, 'B', '3 voltas. Barra: Comp 70/55, Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Wall Ball', 3, '20', 0, 'B', 'Bola: Comp 30/20, Rx 20/16, Int 16/14, Sc 10/8 lb.');
    perform pg_temp.it(d, 'Run', 1, '400 m', 0, null, 'Pay-out: corra 400 m e pare o tempo.');
    perform pg_temp.it(d, 'Arnold Press', 3, '10-12', 60, 'C', 'Acessórios: 3 voltas.');
    perform pg_temp.it(d, 'Dumbbell Floor Press', 3, '10-12', 60, 'C');

    d := pg_temp.dy(t, 'Deadlift 2RM + partner 21-15-9 (cap 18 min)', 'Terra 2RM + 21-15-9 em dupla (cap 18 min)');
    perform pg_temp.wu(d, 'Deadlift Isometric', '3 x 3 s', 'Overcoming: puxe a barra travada por 3 s, 3 vezes.'); perform pg_temp.wu(d, 'Jump Squat', '10'); perform pg_temp.wu(d, 'Single-Leg Hip Thrust', '10 + 10');
    perform pg_temp.it(d, 'Deadlift', 6, '2', 150, null, 'Força: suba a carga até achar seu 2RM. Cap 10 min.');
    perform pg_temp.it(d, 'Front Squat', 2, '21', 0, 'B', 'WOD em duplas (cap 18 min): 2 voltas de 21, depois 2 de 15, depois 2 de 9. Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Toes to Bar', 2, '21', 0, 'B');
    perform pg_temp.it(d, 'Hang Squat Clean', 2, '15', 0, 'C');
    perform pg_temp.it(d, 'Toes to Bar', 2, '15', 0, 'C');
    perform pg_temp.it(d, 'Cluster', 2, '9', 0, 'D', 'Cluster = squat clean + thruster.');
    perform pg_temp.it(d, 'Toes to Bar', 2, '9', 0, 'D');

    d := pg_temp.dy(t, 'Front Squat 70-75% + For Time with KB swings (cap 14 min)', 'Front Squat 70-75% + For Time com swings (cap 14 min)');
    perform pg_temp.wu(d, 'Zercher Squat', '5'); perform pg_temp.wu(d, 'Single-Leg Romanian Deadlift', '5 + 5', 'Stiff unilateral com barra.'); perform pg_temp.wu(d, 'Single-Leg Hip Thrust', '5 + 5', 'Com barra.');
    perform pg_temp.it(d, 'Front Squat', 4, '5', 0, 'B', 'Força (cap 15 min): 2x5 a 70% + 2x5 a 75%, descida em 3 s. A cada série: 5 flexões nórdicas.');
    perform pg_temp.it(d, 'Nordic Hamstring Curl', 4, '5', 120, 'B');
    perform pg_temp.it(d, 'Kettlebell Swing', 1, '30', 0, null, 'WOD For Time (cap 14 min). Buy-in: 30 KB swings.');
    perform pg_temp.it(d, 'Goblet Walking Lunge', 3, '30 m', 0, 'C', '3 voltas.');
    perform pg_temp.it(d, 'Handstand Push-Up', 3, '20', 0, 'C');
    perform pg_temp.it(d, 'Kettlebell Swing', 1, '30', 0, null, 'Pay-out: 30 KB swings e pare o tempo.');

    d := pg_temp.dy(t, 'Back Squat 65-70% + Annie (cap 6 min)', 'Back Squat 65-70% + Annie (cap 6 min)');
    perform pg_temp.wu(d, 'Back Squat', '5', 'Back squat com 10 s de isometria.'); perform pg_temp.wu(d, 'Yielding Lunge Hold', '20 s'); perform pg_temp.wu(d, 'Russian Twist', '10', 'Com KB.');
    perform pg_temp.it(d, 'Back Squat', 4, '6', 0, 'B', 'Força (cap 15 min): 2x6 a 65% + 2x6 a 70%. A cada série: 10 + 10 stiff unilateral.');
    perform pg_temp.it(d, 'Single-Leg Romanian Deadlift', 4, '10 + 10', 120, 'B');
    perform pg_temp.it(d, 'Sit-Up', 5, '50-40-30-20-10', 0, 'C', 'WOD For Time - ANNIE (cap 6 min): 50 sit-ups + 50 DU, 40 + 40, 30 + 30, 20 + 20, 10 + 10.');
    perform pg_temp.it(d, 'Double Under', 5, '50-40-30-20-10', 0, 'C');

    d := pg_temp.dy(t, 'Deadlift 1RM (heavy day) + partner AMRAP 18 min', 'Terra 1RM (heavy day) + AMRAP 18 min em dupla');
    perform pg_temp.wu(d, 'Deadlift Isometric', '3 x 3 s', 'Overcoming: puxe a barra travada por 3 s, 3 vezes.'); perform pg_temp.wu(d, 'Jump Squat', '10'); perform pg_temp.wu(d, 'Single-Leg Hip Thrust', '10 + 10');
    perform pg_temp.it(d, 'Deadlift', 8, '1', 180, null, 'Heavy day: suba a carga até seu 1RM. Cap 12 min.');
    perform pg_temp.it(d, 'Hang Dumbbell Snatch', 1, '12', 0, 'B', 'WOD em duplas - AMRAP 18 min: dividam as reps; sit-ups sincronizados.');
    perform pg_temp.it(d, 'Wall Ball', 1, '24', 0, 'B');
    perform pg_temp.it(d, 'Sit-Up', 1, '24', 0, 'B');
    perform pg_temp.it(d, 'Dumbbell Overhead Squat', 1, '12', 0, 'B');
    perform pg_temp.it(d, 'Wall Ball', 1, '24', 0, 'B');
    perform pg_temp.it(d, 'Sit-Up', 1, '24', 0, 'B');
    perform pg_temp.it(d, 'Double Under', 1, '100', 0, 'B');

    d := pg_temp.dy(t, 'Back Squat 70-75% + 7 rounds for time (cap 15 min)', 'Back Squat 70-75% + 7 voltas por tempo (cap 15 min)');
    perform pg_temp.wu(d, 'Back Squat Isometric', '3 x 3 s', 'Overcoming: empurre a barra travada por 3 s, 3 vezes.'); perform pg_temp.wu(d, 'Depth Drop Stick', '5'); perform pg_temp.wu(d, 'Russian Twist', '20');
    perform pg_temp.it(d, 'Back Squat', 4, '5 / 3', 0, 'B', 'Força (cap 15 min): 2x5 a 70% + 2x3 a 75%. A cada série: 10 + 10 stiff unilateral.');
    perform pg_temp.it(d, 'Single-Leg Romanian Deadlift', 4, '10 + 10', 120, 'B');
    perform pg_temp.it(d, 'Walking Lunge', 7, '20 m', 0, 'C', 'WOD For Time - 7 voltas (cap 15 min).');
    perform pg_temp.it(d, 'Push-Up', 7, '10', 0, 'C');
    perform pg_temp.it(d, 'Run', 7, '200 m', 0, 'C');

    d := pg_temp.dy(t, 'Deadlift 70-75% + Diane (cap 7 min)', 'Terra 70-75% + Diane (cap 7 min)');
    perform pg_temp.wu(d, 'Deadlift Isometric', '3 x 3 s', 'Overcoming: puxe a barra travada por 3 s, 3 vezes.'); perform pg_temp.wu(d, 'Handstand Hold', '20 s'); perform pg_temp.wu(d, 'Monster Mountain Climber', '20');
    perform pg_temp.it(d, 'Deadlift', 4, '5', 0, 'B', 'Força (cap 12-15 min): 2x5 a 70% + 2x5 a 75%. A cada série: 10 flexões nórdicas inversas.');
    perform pg_temp.it(d, 'Reverse Nordic', 4, '10', 120, 'B');
    perform pg_temp.it(d, 'Deadlift', 3, '21-15-9', 0, 'C', 'WOD For Time - DIANE (cap 7 min): 21 deadlifts + 21 HSPU, 15 + 15, 9 + 9. Barra: Rx 100/70, Int 80/55, Sc 60/35 kg.');
    perform pg_temp.it(d, 'Handstand Push-Up', 3, '21-15-9', 0, 'C');

    d := pg_temp.dy(t, 'Front Squat 75-80% + EMOM 12 min', 'Front Squat 75-80% + EMOM 12 min');
    perform pg_temp.wu(d, 'Zercher Squat', '5'); perform pg_temp.wu(d, 'Good Morning', '10'); perform pg_temp.wu(d, 'Yielding Lunge Hold', '15 s + 15 s');
    perform pg_temp.it(d, 'Front Squat', 4, '4 / 2', 0, 'B', 'Força: 2x4 a 75% com descida de 3 s + 2x2 a 80% com 2 s de pausa embaixo. A cada série: 10 + 10 stiff unilateral.');
    perform pg_temp.it(d, 'Single-Leg Romanian Deadlift', 4, '10 + 10', 120, 'B');
    perform pg_temp.it(d, 'Wall Ball', 4, '10-15', 0, 'C', 'WOD EMOM 12 min (4 voltas): minuto 1 wall ball, minuto 2 box jump, minuto 3 devil press.');
    perform pg_temp.it(d, 'Box Jump', 4, '10-15', 0, 'C');
    perform pg_temp.it(d, 'Devil Press', 4, '4-6', 0, 'C');

    d := pg_temp.dy(t, 'Back Squat 75-80% + AMRAP 15 min', 'Back Squat 75-80% + AMRAP 15 min');
    perform pg_temp.wu(d, 'Back Squat Isometric', '3 x 3 s', 'Overcoming: empurre a barra travada por 3 s, 3 vezes.'); perform pg_temp.wu(d, 'Depth Drop Stick', '5'); perform pg_temp.wu(d, 'Reverse Lunge', '10');
    perform pg_temp.it(d, 'Back Squat', 4, '4 / 3', 0, 'B', 'Força: 2x4 a 75% + 2x3 a 80%. A cada série: 10 + 10 stiff unilateral com halter.');
    perform pg_temp.it(d, 'Single-Leg Romanian Deadlift', 4, '10 + 10', 120, 'B');
    perform pg_temp.it(d, 'Dumbbell Overhead Lunge', 1, '10', 0, 'C', 'WOD AMRAP 15 min. Primeiro 10 lunges com o halter no braço direito.');
    perform pg_temp.it(d, 'Double Under', 1, '50', 0, 'C');
    perform pg_temp.it(d, 'Dumbbell Overhead Lunge', 1, '10', 0, 'C', 'Agora com o halter no braço esquerdo.');
    perform pg_temp.it(d, 'Double Under', 1, '50', 0, 'C');
    perform pg_temp.it(d, 'Strict Pull-Up', 1, '6/4', 0, 'C', '6 homens / 4 mulheres.');

    d := pg_temp.dy(t, 'Front Squat 75-80% paused + 3 rounds for time (cap 15 min)', 'Front Squat 75-80% com pausa + 3 voltas (cap 15 min)');
    perform pg_temp.wu(d, 'Zercher Squat', '10'); perform pg_temp.wu(d, 'Good Morning', '10'); perform pg_temp.wu(d, 'Yielding Lunge Hold', '20 s + 20 s');
    perform pg_temp.it(d, 'Front Squat', 4, '3 / 2', 0, 'B', 'Força (cap 15 min): 2x3 a 75% com 3 s de pausa + 2x2 a 80% com 2 s de pausa. A cada série: 5 flexões nórdicas.');
    perform pg_temp.it(d, 'Nordic Hamstring Curl', 4, '5', 120, 'B');
    perform pg_temp.it(d, 'Clean and Jerk', 3, '10', 0, 'C', 'WOD For Time - 3 voltas (cap 15 min). Hang clean and jerk. Barra: Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Run', 3, '600 m', 0, 'C');

    d := pg_temp.dy(t, 'Back Squat paused 70-75% + every 4 min x 4', 'Back Squat com pausa 70-75% + a cada 4 min x 4');
    perform pg_temp.wu(d, 'Back Squat', '5'); perform pg_temp.wu(d, 'Good Morning', '5'); perform pg_temp.wu(d, 'Side Plank', '20 s');
    perform pg_temp.it(d, 'Back Squat', 4, '3 / 2', 0, 'B', 'Força: 2x3 a 70% + 2x2 a 75%, 2 s de pausa embaixo. A cada série: 5 + 5 stiff unilateral.');
    perform pg_temp.it(d, 'Single-Leg Romanian Deadlift', 4, '5 + 5', 120, 'B');
    perform pg_temp.it(d, 'Dumbbell Hang Clean', 4, '6', 0, 'C', 'WOD: a cada 4 min por 16 min (4 voltas). Descanse o que sobrar de cada bloco.');
    perform pg_temp.it(d, 'Dumbbell Squat', 4, '10', 0, 'C');
    perform pg_temp.it(d, 'Dumbbell Front Rack Lunge', 4, '12', 0, 'C');

    d := pg_temp.dy(t, 'Aerobic bodybuilder EMOM 12 + AMRAP 12 min', 'Aerobic bodybuilder EMOM 12 + AMRAP 12 min');
    perform pg_temp.wu(d, 'Deadlift', '10'); perform pg_temp.wu(d, 'Turkish Get-Up Sit-Up', '5 + 5'); perform pg_temp.wu(d, 'Dead Hang', '10-15 s');
    perform pg_temp.it(d, 'Kettlebell Deadlift', 3, '10', 0, 'B', 'Aerobic bodybuilder - EMOM 12 min (3 voltas): minuto 1 terra com KB, minuto 2 farmer walk, minuto 3 remada curvada, minuto 4 shuttle run.');
    perform pg_temp.it(d, 'Farmer''s Carry', 3, '40 m', 0, 'B');
    perform pg_temp.it(d, 'Barbell Row', 3, '10', 0, 'B');
    perform pg_temp.it(d, 'Shuttle Run', 3, '40 s', 0, 'B');
    perform pg_temp.it(d, 'Toes to Bar', 1, '10', 0, 'C', 'WOD AMRAP 12 min.');
    perform pg_temp.it(d, 'Double Under', 1, '60', 0, 'C');

    d := pg_temp.dy(t, 'Front Squat 80-85% paused + EMOM 15 min', 'Front Squat 80-85% com pausa + EMOM 15 min');
    perform pg_temp.wu(d, 'Front Squat', '5', 'Front squat com 2 s de pausa.'); perform pg_temp.wu(d, 'Box Back Extension', '10'); perform pg_temp.wu(d, 'Box Step-Up', '5 + 5');
    perform pg_temp.it(d, 'Front Squat', 4, '3 / 2', 0, 'B', 'Força: 2x3 a 80% + 2x2 a 85%, 2 s de pausa. A cada série: 5 box jumps.');
    perform pg_temp.it(d, 'Box Jump', 4, '5', 120, 'B');
    perform pg_temp.it(d, 'Burpee Box Jump Over', 5, '6-10', 0, 'C', 'WOD EMOM 15 min (5 voltas): minuto 1 burpee box jump over, minuto 2 power clean, minuto 3 HSPU.');
    perform pg_temp.it(d, 'Power Clean', 5, '6', 0, 'C');
    perform pg_temp.it(d, 'Handstand Push-Up', 5, '6-10', 0, 'C');

    d := pg_temp.dy(t, 'Front Squat 85-90% + 7 rounds for time (cap 14 min)', 'Front Squat 85-90% + 7 voltas por tempo (cap 14 min)');
    perform pg_temp.wu(d, 'Power Clean', '3'); perform pg_temp.wu(d, 'Front Squat', '3'); perform pg_temp.wu(d, 'Double Under', '20'); perform pg_temp.wu(d, 'Plank', '30 s');
    perform pg_temp.it(d, 'Front Squat', 5, '3 / 1', 0, 'B', 'Força: 3x3 a 85% + 2x1 a 90%, 2 s de pausa. A cada série: 5 box jumps.');
    perform pg_temp.it(d, 'Box Jump', 5, '5', 120, 'B');
    perform pg_temp.it(d, 'Back Squat', 7, '7', 0, 'C', 'WOD For Time - 7 voltas (cap 14 min). Barra: Rx 60/45 e Int 50/35 kg com DU; Sc 40/25 kg com SU.');
    perform pg_temp.it(d, 'Double Under', 7, '75', 0, 'C');

    -- ======================= 4. SHOULDERS & HANDSTAND =======================
    t := pg_temp.tpl('hcx-box-shoulders', 'Box WODs - Shoulders & Handstand - 6 Classes', 'WODs de Box - Ombros e parada de mão - 6 aulas', 2,
        'Six box classes with strict press, handstand holds, walks and push-ups, each followed by a WOD.' || v_en,
        'Seis aulas de box com desenvolvimento, parada de mão, caminhada e HSPU, cada uma seguida de um WOD.' || v_pt);

    d := pg_temp.dy(t, 'Strict press 2RM + partner AMRAP 14 min', 'Shoulder press 2RM + AMRAP 14 min em dupla');
    perform pg_temp.wu(d, 'Single-Arm Dumbbell Z-Press', '10 + 10'); perform pg_temp.wu(d, 'Plank', '30 s'); perform pg_temp.wu(d, 'Monster Mountain Climber', '10');
    perform pg_temp.it(d, 'Handstand Plate', 4, '10', 60, null, 'Ginástica (HSW): 4x10. Cap 8 min.');
    perform pg_temp.it(d, 'Overhead Press', 6, '2', 120, null, 'Força: suba a carga até achar seu 2RM. Cap 10 min.');
    perform pg_temp.it(d, 'Shoulder to Overhead', 1, '8', 0, 'B', 'WOD em duplas - AMRAP 14 min. Barra: Comp 70/55, Rx 60/45, Int 50/35, Sc 40/25 kg.');
    perform pg_temp.it(d, 'Burpee Box Jump Over', 1, '8', 0, 'B');
    perform pg_temp.it(d, 'Toes to Bar', 1, '12', 0, 'B');
    perform pg_temp.it(d, 'Muscle Clean and Press', 3, '10', 60, 'C', 'Acessórios: 3 voltas.');
    perform pg_temp.it(d, 'Sumo Deadlift High Pull', 3, '10', 60, 'C');

    d := pg_temp.dy(t, 'Handstand EMOM 12 + AMRAP 20 min', 'EMOM de parada de mão 12 + AMRAP 20 min');
    perform pg_temp.wu(d, 'Press to Wall', '10'); perform pg_temp.wu(d, 'Box Step Over', '10'); perform pg_temp.wu(d, 'Run', '100 m');
    perform pg_temp.it(d, 'Wall Walk', 4, '1-2', 0, 'B', 'Ginástica HSPU/HSW - EMOM 12 min (4 voltas): minuto 1 wall walk, minuto 2 HSPU, minuto 3 bike ou remo.');
    perform pg_temp.it(d, 'Strict Handstand Push-Up', 4, '4-6', 0, 'B', 'Ou flexão com descida de 3 s.');
    perform pg_temp.it(d, 'Assault Bike Sprint', 4, '10 s', 0, 'B', 'Tudo que tiver, na bike ou no remo.');
    perform pg_temp.it(d, 'Handstand Walk', 1, '16 m', 0, 'C', 'WOD AMRAP 20 min com qualidade. Ou 2 wall walks.');
    perform pg_temp.it(d, 'Dumbbell Hang Clean and Jerk', 1, '16', 0, 'C');
    perform pg_temp.it(d, 'Run', 1, '200 m', 0, 'C');

    d := pg_temp.dy(t, 'Handstand holds + press 70-75% + 5 x 1 min', 'Parada de mão + press 70-75% + 5 x 1 min');
    perform pg_temp.wu(d, 'Monster Mountain Climber', '10'); perform pg_temp.wu(d, 'Plank Shoulder Tap', '30'); perform pg_temp.wu(d, 'Hollow Rock', '30 s');
    perform pg_temp.it(d, 'Freestanding Handstand Hold', 3, '10 s', 0, 'B', 'Ginástica HSW: 3 voltas (cap 6 min).');
    perform pg_temp.it(d, 'Handstand Hold', 3, '20-30 s', 60, 'B', 'Na parede.');
    perform pg_temp.it(d, 'Overhead Press', 4, '5', 0, 'C', 'Força shoulder press (cap 15 min): 2x5 a 70% + 2x5 a 75%. A cada série: 20 gorilla rows com KB.');
    perform pg_temp.it(d, 'Gorilla Row', 4, '20', 120, 'C');
    perform pg_temp.it(d, 'Kettlebell Swing', 5, '15', 0, 'D', 'WOD: 5 voltas de 1 min: 15 KB swings e depois o máximo de DU até fechar o minuto. Descanse 1 min.');
    perform pg_temp.it(d, 'Double Under', 5, 'max', 60, 'D');

    d := pg_temp.dy(t, 'Handstand plate + press 75-80% + clean / wall walk ladder', 'Handstand plate + press 75-80% + escada clean / wall walk');
    perform pg_temp.wu(d, 'Power Clean', '5'); perform pg_temp.wu(d, 'Monster Mountain Climber', '20'); perform pg_temp.wu(d, 'Hollow Rock', '15');
    perform pg_temp.it(d, 'Handstand Plate', 3, '10', 60, null, 'A - ginástica: 3 voltas (6 min).');
    perform pg_temp.it(d, 'Overhead Press', 4, '4 / 3', 0, 'B', 'B - força shoulder press: 2x4 a 75% + 2x3 a 80%. A cada série: 20 gorilla rows.');
    perform pg_temp.it(d, 'Gorilla Row', 4, '20', 120, 'B');
    perform pg_temp.it(d, 'Power Clean', 5, '10-8-6-4-2', 0, 'C', 'WOD For Time (cap 12 min): 10 cleans + 1 wall walk, 8 + 2, 6 + 3, 4 + 4, 2 + 5.');
    perform pg_temp.it(d, 'Wall Walk', 5, '1-2-3-4-5', 0, 'C');

    d := pg_temp.dy(t, 'HSPU super-set + AMRAP 20 min', 'Super-set de HSPU + AMRAP 20 min');
    perform pg_temp.wu(d, 'Overcoming Press', '3 x 3 s', 'Overcoming: empurre a barra travada por 3 s, 3 vezes.'); perform pg_temp.wu(d, 'Plank', '40 s'); perform pg_temp.wu(d, 'Shuttle Run', '5', 'Ida e volta de 7 m.');
    perform pg_temp.it(d, 'Z-Press', 3, '8-10', 30, 'B', 'Ginástica HSPU - super-set, 3 voltas (cap 12 min).');
    perform pg_temp.it(d, 'Strict Handstand Push-Up', 3, '4-8', 30, 'B', 'Ou flexão com descida de 3 s.');
    perform pg_temp.it(d, 'Kipping Handstand Push-Up', 3, '10-15', 60, 'B');
    perform pg_temp.it(d, 'Run', 1, '400 m', 0, 'C', 'WOD AMRAP 20 min.');
    perform pg_temp.it(d, 'Push-Up', 1, '20', 0, 'C');
    perform pg_temp.it(d, 'Sit-Up', 1, '20', 0, 'C');

    d := pg_temp.dy(t, 'Handstand walk skills + AMRAP 15 min', 'Técnica de HSW + AMRAP 15 min');
    perform pg_temp.wu(d, 'Plank Shoulder Tap', '20'); perform pg_temp.wu(d, 'Single-Leg Romanian Deadlift', '5 + 5', 'Terra unilateral com KB.'); perform pg_temp.wu(d, 'Single-Leg Hip Thrust', '10 + 10');
    perform pg_temp.it(d, 'Handstand Hold', 4, '20 s', 30, 'B', 'Ginástica HSW: 3-4 voltas (cap 12 min).');
    perform pg_temp.it(d, 'Handstand Plate', 4, '10', 30, 'B');
    perform pg_temp.it(d, 'Wheelbarrow Walk', 4, '10 m', 60, 'B');
    perform pg_temp.it(d, 'Handstand Walk', 1, '10 m', 0, 'C', 'WOD AMRAP 15 min. Ou 1 wall walk.');
    perform pg_temp.it(d, 'Kettlebell Deadlift', 1, '10', 0, 'C', 'KB ou halter.');
    perform pg_temp.it(d, 'Double Under', 1, '75', 0, 'C');

    -- ======================= 5. GYMNASTICS =======================
    t := pg_temp.tpl('hcx-box-gymnastics', 'Box WODs - Gymnastics (Pull-Up, Muscle-Up, T2B) - 14 Classes', 'WODs de Box - Ginástica (barra, muscle-up, T2B) - 14 aulas', 3,
        'Fourteen box classes with pull-up, muscle-up, dip and toes-to-bar skills by level (beginner, intermediate, advanced), each followed by a WOD.' || v_en,
        'Catorze aulas de box com técnica de barra, muscle-up, mergulho e toes to bar por nível (iniciante, intermediário, avançado), cada uma seguida de um WOD.' || v_pt);

    d := pg_temp.dy(t, 'Ring muscle-up skills + AMRAP 10 min ladder', 'Técnica de RMU + AMRAP 10 min em escada');
    perform pg_temp.wu(d, 'Ring L-Sit', '15 s'); perform pg_temp.wu(d, 'Box Dip Hold', '20 s'); perform pg_temp.wu(d, 'Alternating V-Up', '20');
    perform pg_temp.it(d, 'Kipping Box Dip', 3, '5', 0, 'B', 'Ginástica RMU (cap 12 min): 3-4 voltas.');
    perform pg_temp.it(d, 'Box Back Extension', 3, '15', 60, 'B');
    perform pg_temp.it(d, 'Ring Muscle-Up', 6, '2', 0, 'C', 'Avançados, no lugar do bloco acima: E2MOM 12 min (a cada 2 min) 2 RMU + 4 ring dips.');
    perform pg_temp.it(d, 'Ring Dip', 6, '4', 0, 'C');
    perform pg_temp.it(d, 'Box Jump', 1, '2-4-6-8-10...', 0, 'D', 'WOD AMRAP 10 min em escada: 2 box jumps + 2 DB snatch, 4 + 4, 6 + 6... até o tempo acabar.');
    perform pg_temp.it(d, 'Dumbbell Snatch', 1, '2-4-6-8-10...', 0, 'D', 'Halter: Comp 22,5/20, Rx 20/16, Int 16/12, Sc 10/8 kg.');

    d := pg_temp.dy(t, 'Bar muscle-up by level + AMRAP 10 min', 'BMU por nível + AMRAP 10 min');
    perform pg_temp.wu(d, 'Band Pulldown', '5', 'Pausa de 3 s.'); perform pg_temp.wu(d, 'Sit-Up', '10', 'Com anilha.'); perform pg_temp.wu(d, 'Ground to Overhead', '10', 'Com anilha.');
    perform pg_temp.it(d, 'Bar Muscle-Up', 4, 'max', 90, null, 'Ginástica BMU - avançados: 4 séries do máximo sem parar.');
    perform pg_temp.it(d, 'Dragon Explosion', 4, '10', 0, 'B', 'Intermediários: 4 voltas.');
    perform pg_temp.it(d, 'Hollow to Arch', 4, '5', 0, 'B');
    perform pg_temp.it(d, 'Box Bar Muscle-Up Drill', 4, '5', 0, 'B');
    perform pg_temp.it(d, 'Ring Row', 4, '10', 0, 'C', 'Iniciantes: 4 voltas.');
    perform pg_temp.it(d, 'Box Dip', 4, '8-10', 0, 'C');
    perform pg_temp.it(d, 'Hollow Rock', 4, '10', 0, 'C');
    perform pg_temp.it(d, 'Burpee Over Line', 1, '10', 0, 'D', 'WOD AMRAP 10 min.');
    perform pg_temp.it(d, 'Kettlebell Swing', 1, '10', 0, 'D');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 1, '10', 0, 'D');

    d := pg_temp.dy(t, 'Strict pull-up E2MOM + Cindy (AMRAP 20 min)', 'Barra estrita E2MOM + Cindy (AMRAP 20 min)');
    perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Side Plank', '20 s'); perform pg_temp.wu(d, 'Slow Squat', '10');
    perform pg_temp.it(d, 'Strict Pull-Up', 5, '3-5', 120, null, 'Ginástica força: E2MOM 10 min (a cada 2 min).');
    perform pg_temp.it(d, 'Pull-Up', 1, '5', 0, 'B', 'WOD AMRAP 20 min - CINDY: máximo de voltas.');
    perform pg_temp.it(d, 'Push-Up', 1, '10', 0, 'B');
    perform pg_temp.it(d, 'Bodyweight Squat', 1, '15', 0, 'B');

    d := pg_temp.dy(t, 'Toes-to-bar skills + AMRAP 12 min', 'Técnica de T2B + AMRAP 12 min');
    perform pg_temp.wu(d, 'Power Snatch', '5'); perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Side Plank with Hip Abduction', '10 + 10');
    perform pg_temp.it(d, 'Strict Toes to Bar', 3, '6-8', 30, 'B', 'Ginástica T2B: 3 voltas. Iniciantes: 10 swings na barra no lugar do T2B estrito.');
    perform pg_temp.it(d, 'V-Up', 3, '20', 30, 'B');
    perform pg_temp.it(d, 'Floor Back Extension', 3, '10', 60, 'B');
    perform pg_temp.it(d, 'Power Snatch', 1, '3', 0, 'C', 'WOD AMRAP 12 min.');
    perform pg_temp.it(d, 'Toes to Bar', 1, '9', 0, 'C');
    perform pg_temp.it(d, 'Double Under', 1, '32', 0, 'C');

    d := pg_temp.dy(t, 'Ring muscle-up drills + AMRAP 12 min', 'Educativos de RMU + AMRAP 12 min');
    perform pg_temp.wu(d, 'Box Dip', '10'); perform pg_temp.wu(d, 'Push-Up Hold', '10 s'); perform pg_temp.wu(d, 'Meio Sugado', '5');
    perform pg_temp.it(d, 'Russian Push-Up', 4, '6-8', 0, 'B', 'Ginástica RMU: 4 voltas (cap 12 min).');
    perform pg_temp.it(d, 'Ring Support Swing', 4, '6-8', 60, 'B');
    perform pg_temp.it(d, 'Box Jump', 1, '10', 0, 'C', 'WOD AMRAP 12 min.');
    perform pg_temp.it(d, 'Wall Ball', 1, '10', 0, 'C', 'Bola: Rx 20/16, Int 16/14, Sc 10/8 lb.');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 1, '7', 0, 'C');
    perform pg_temp.it(d, 'Devil Press', 1, '4', 0, 'C', 'Halter: Rx 20/16, Int 16/12, Sc 12/8 kg.');

    d := pg_temp.dy(t, 'Pull-up skills by level + Fran (cap 7 min)', 'Barra por nível + Fran (cap 7 min)');
    perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Thruster', '10'); perform pg_temp.wu(d, 'Side Plank', '20 s');
    perform pg_temp.it(d, 'Kipping Drill on Box', 3, '5', 0, 'B', 'Ginástica pull-up (kipping / butterfly) - iniciantes: 3 voltas.');
    perform pg_temp.it(d, 'Ring Row', 3, '5', 0, 'B');
    perform pg_temp.it(d, 'Dead Hang', 3, '20 s', 60, 'B');
    perform pg_temp.it(d, 'Butterfly Drill on Box', 3, '5', 0, 'C', 'Intermediários: 3 voltas.');
    perform pg_temp.it(d, 'Strict Pull-Up', 3, '5', 0, 'C');
    perform pg_temp.it(d, 'Scapular Butterfly', 3, '5-8', 60, 'C');
    perform pg_temp.it(d, 'Weighted Strict Pull-Up', 5, '5', 120, null, 'Avançados: 5x5 com carga.');
    perform pg_temp.it(d, 'Thruster', 3, '21-15-9', 0, 'D', 'WOD For Time - FRAN (cap 7 min): 21 thrusters + 21 pull-ups, 15 + 15, 9 + 9. Barra: Rx 40/35, Int 25/20, Sc 20/15 kg.');
    perform pg_temp.it(d, 'Pull-Up', 3, '21-15-9', 0, 'D');

    d := pg_temp.dy(t, 'Partner triple AMRAP (3 x 10 min)', 'Triplo AMRAP em dupla (3 x 10 min)');
    perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Prone Weighted Angel', '10'); perform pg_temp.wu(d, 'Alternating V-Up', '10 + 10');
    perform pg_temp.it(d, 'Sandbag Over Shoulder', 1, '10', 0, 'B', 'WOD em duplas. A: AMRAP 10 min, agachamento e sit-up sincronizados. Depois descanse 2 min.');
    perform pg_temp.it(d, 'Bodyweight Squat', 1, '20', 0, 'B');
    perform pg_temp.it(d, 'Sit-Up', 1, '20', 0, 'B');
    perform pg_temp.it(d, 'Run', 1, '100 m', 0, 'C', 'B: AMRAP 10 min. Barra: Rx 60/45, Int 50/35, Sc 40/25 kg. Depois descanse 2 min.');
    perform pg_temp.it(d, 'Rope Climb', 1, '1', 0, 'C');
    perform pg_temp.it(d, 'Power Snatch', 1, '6', 0, 'C');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 1, '15', 0, 'D', 'C: AMRAP 10 min. Halter: Rx 22,5/16, Int 16/12,5, Sc 10/8 kg.');
    perform pg_temp.it(d, 'Double Under', 1, '50', 0, 'D');
    perform pg_temp.it(d, 'Dumbbell Snatch', 1, '6', 0, 'D');

    d := pg_temp.dy(t, 'Pull-up technique + strength + partner AMRAP 15 min', 'Técnica e força de barra + AMRAP 15 min em dupla');
    perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Side Plank', '20 s'); perform pg_temp.wu(d, 'Slow Squat', '10');
    perform pg_temp.it(d, 'Butterfly Drill on Box', 3, '10', 60, null, 'A - técnica: 3 séries de neural na caixa (butterfly ou kipping). Avançados: 15 s segurando com o queixo acima da barra.');
    perform pg_temp.it(d, 'Strict Pull-Up', 4, '4-6', 120, null, 'B - força: E2MOM 8 min (a cada 2 min).');
    perform pg_temp.it(d, 'Kettlebell Deadlift', 1, '4', 0, 'C', 'WOD em duplas - AMRAP 15 min: um faz o complexo com KB/DB enquanto o outro faz o complexo de ginástica, depois trocam. Iniciantes: 10 pull-ups no lugar do complexo de ginástica.');
    perform pg_temp.it(d, 'Dumbbell Front Squat', 1, '2', 0, 'C', 'KB ou halter.');
    perform pg_temp.it(d, 'Shoulder to Overhead', 1, '2', 0, 'C', 'KB ou halter.');
    perform pg_temp.it(d, 'Pull-Up', 1, '4', 0, 'C', 'Complexo de ginástica: 4 pull-ups + 4 C2B + 2 BMU.');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 1, '4', 0, 'C');
    perform pg_temp.it(d, 'Bar Muscle-Up', 1, '2', 0, 'C');

    d := pg_temp.dy(t, 'Pull-up technique + strength + Helen (cap 12 min)', 'Técnica e força de barra + Helen (cap 12 min)');
    perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Side Plank with Hip Abduction', '10 + 10'); perform pg_temp.wu(d, 'Slow Squat', '10');
    perform pg_temp.it(d, 'Butterfly Drill on Box', 3, '10', 60, null, 'A - técnica: 3 séries de neural (butterfly ou kipping). Avançados: 15 s de isometria com o queixo acima da barra.');
    perform pg_temp.it(d, 'Strict Pull-Up', 4, '4-6', 120, null, 'B - força: a cada 2 min por 8 min.');
    perform pg_temp.it(d, 'Run', 3, '400 m', 0, 'C', 'WOD For Time - HELEN, 3 voltas (cap 12 min).');
    perform pg_temp.it(d, 'Kettlebell Swing', 3, '21', 0, 'C');
    perform pg_temp.it(d, 'Pull-Up', 3, '12', 0, 'C');

    d := pg_temp.dy(t, 'Ring muscle-up drills + AMRAP 12 min', 'Educativos de RMU + AMRAP 12 min');
    perform pg_temp.wu(d, 'Goblet Squat', '10'); perform pg_temp.wu(d, 'Kettlebell Chop Press', '5 + 5'); perform pg_temp.wu(d, 'Turkish Get-Up Sit-Up', '5 + 5');
    perform pg_temp.it(d, 'Low Ring Transition', 4, '5', 30, 'B', 'Ginástica RMU: 4 voltas (cap 15 min).');
    perform pg_temp.it(d, 'Box Dip', 4, '5', 30, 'B');
    perform pg_temp.it(d, 'Hollow Rock', 4, '15', 60, 'B');
    perform pg_temp.it(d, 'Ring Muscle-Up', 7, '2-4', 0, 'C', 'Avançados, no lugar do bloco acima: E2MOM 14 min.');
    perform pg_temp.it(d, 'Double Under', 7, '40', 0, 'C');
    perform pg_temp.it(d, 'Kettlebell Deadlift', 1, '10', 0, 'D', 'WOD AMRAP 12 min. Terra com 2 KB ou 2 halteres.');
    perform pg_temp.it(d, 'Bar Muscle-Up', 1, '5', 0, 'D', 'Ou 10 C2B / pull-ups.');
    perform pg_temp.it(d, 'Box Jump', 1, '15', 0, 'D');

    d := pg_temp.dy(t, 'Pulling super-set + partner 3 x AMRAP 7 min', 'Super-set de puxada + 3 x AMRAP 7 min em dupla');
    perform pg_temp.wu(d, 'Slow Squat', '10'); perform pg_temp.wu(d, 'Jumping Jack', '20'); perform pg_temp.wu(d, 'Single-Arm Ring Row', '5 + 5');
    perform pg_temp.it(d, 'Barbell Row', 3, '15 s', 0, 'B', 'Super-set: 3 voltas, descanso 1-2 min. Remada curvada supinada parada (isometria).');
    perform pg_temp.it(d, 'Strict Chest to Bar', 3, '4-6', 0, 'B', 'Ou pull-up estrito.');
    perform pg_temp.it(d, 'Hollow Rock', 3, '15', 90, 'B', 'Com anilha.');
    perform pg_temp.it(d, 'Ring Muscle-Up', 3, '6/4', 0, 'C', 'WOD em duplas: 3 voltas de AMRAP 7 min. Muscle-up 6 homens / 4 mulheres (argola ou barra), depois 6 T2B. Entre as voltas: 2 min de descanso com 200 m de corrida.');
    perform pg_temp.it(d, 'Toes to Bar', 3, '6', 0, 'C');
    perform pg_temp.it(d, 'Dumbbell Hang Clean and Jerk', 3, '12', 0, 'C');
    perform pg_temp.it(d, 'Double Under', 3, '62', 120, 'C');

    d := pg_temp.dy(t, 'Kipping / butterfly pull-up skills + AMRAP 14 min', 'Técnica de kipping / butterfly + AMRAP 14 min');
    perform pg_temp.wu(d, 'Hollow Rock', '15'); perform pg_temp.wu(d, 'Dead Hang', '15 s'); perform pg_temp.wu(d, 'Goblet Squat', '5', 'Com 2 s de pausa.');
    perform pg_temp.it(d, 'Pull-Up Hold', 4, '10-15 s', 0, 'B', 'Ginástica pull-up: 3-4 voltas.');
    perform pg_temp.it(d, 'Butterfly Drill on Box', 4, '10', 0, 'B', 'Neural butterfly ou kipping.');
    perform pg_temp.it(d, 'Butterfly Pull-Up', 4, '3-5', 60, 'B', 'Butterfly ou kipping.');
    perform pg_temp.it(d, 'Weighted Strict Pull-Up', 5, '4-6', 0, 'C', 'Avançados, no lugar do bloco acima: a cada 2 min.');
    perform pg_temp.it(d, 'Double Under', 5, '20', 0, 'C');
    perform pg_temp.it(d, 'Double Under', 1, '42', 0, 'D', 'WOD AMRAP 14 min.');
    perform pg_temp.it(d, 'Pistol Squat', 1, '12', 0, 'D');
    perform pg_temp.it(d, 'Bar Muscle-Up', 1, '6/4', 0, 'D', '6 homens / 4 mulheres, ou 10 C2B.');

    d := pg_temp.dy(t, 'Bar muscle-up drills + 3 x AMRAP 5 min', 'Educativos de BMU + 3 x AMRAP 5 min');
    perform pg_temp.wu(d, 'L-Sit', '20 s'); perform pg_temp.wu(d, 'Band Pulldown', '10'); perform pg_temp.wu(d, 'Medicine Ball Thruster', '10');
    perform pg_temp.it(d, 'Hip Drill with PVC', 3, '5', 0, 'B', 'Ginástica BMU: 3 voltas.');
    perform pg_temp.it(d, 'Low Bar Muscle-Up Drill', 3, '3-5', 60, 'B');
    perform pg_temp.it(d, 'Pull-Up', 6, '3', 0, 'C', 'Avançados: E2MOM 12 min: 3 pull-ups + 3 C2B + 3 BMU + 15 extensões lombares.');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 6, '3', 0, 'C');
    perform pg_temp.it(d, 'Bar Muscle-Up', 6, '3', 0, 'C');
    perform pg_temp.it(d, 'Back Extension', 6, '15', 0, 'C');
    perform pg_temp.it(d, 'Wall Ball', 3, '12', 0, 'D', 'WOD: 3 blocos de AMRAP 5 min, com 2 min de descanso entre eles.');
    perform pg_temp.it(d, 'Chest to Bar Pull-Up', 3, '6', 0, 'D');
    perform pg_temp.it(d, 'Box Jump Over', 3, '8', 120, 'D');

    d := pg_temp.dy(t, 'Core strength E2MOM + AMRAP 25 min for quality', 'Força de core E2MOM + AMRAP 25 min com qualidade');
    perform pg_temp.wu(d, 'Scapular Pull-Up', '10'); perform pg_temp.wu(d, 'Single-Arm Ring Row', '5 + 5'); perform pg_temp.wu(d, 'Ankle Mobility with Kettlebell', '5 + 5');
    perform pg_temp.it(d, 'Strict Toes to Bar', 3, '4-6', 0, 'B', 'Ginástica força - E2MOM 10 min: bloco 1 = T2B estrito + 20 V-ups alternados; bloco 2 = 8 + 8 chop press com KB. Alterne a cada 2 min.');
    perform pg_temp.it(d, 'Alternating V-Up', 3, '20', 0, 'B');
    perform pg_temp.it(d, 'Kettlebell Chop Press', 3, '8 + 8', 0, 'B');
    perform pg_temp.it(d, 'Run', 1, '400 m', 0, 'C', 'WOD AMRAP 25 min com qualidade.');
    perform pg_temp.it(d, 'Rowing Machine', 1, '12/10 cal', 0, 'C', 'Remo, bike ou ski. 12 cal homens / 10 cal mulheres.');
    perform pg_temp.it(d, 'Bodyweight Squat', 1, '20', 0, 'C');
    perform pg_temp.it(d, 'Toes to Bar', 1, '10', 0, 'C');
end;
$$;

-- Check: 5 templates; classes 7 + 6 + 14 + 6 + 14 = 47.
select t.slug, t.name_pt, count(distinct d.id) as aulas, count(e.id) as exercicios
from public.workout_templates t
join public.template_days d on d.template_id = t.id
join public.template_exercises e on e.template_day_id = d.id
where t.slug like 'hcx-%' group by t.slug, t.name_pt order by t.slug;
