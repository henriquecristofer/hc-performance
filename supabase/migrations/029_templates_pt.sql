-- 029: Portuguese names, descriptions and day titles for the HC Performance templates.
-- The English columns stay as they are; the app shows the *_pt columns when the language is Portuguese.

alter table public.workout_templates add column if not exists name_pt text;
alter table public.workout_templates add column if not exists description_pt text;
alter table public.template_days add column if not exists title_pt text;

-- ---------------------------------------------------------------------------
-- Template names and descriptions (by slug)
-- ---------------------------------------------------------------------------
update public.workout_templates w
set name_pt = v.name_pt, description_pt = v.description_pt || case when v.rules then ' Séries de trabalho: pare 1-2 repetições antes da falha. Descanse 2-3 min nos exercícios principais e 1-2 min nos menores. "each side" = repetições por braço ou perna.' else '' end
from (values
  ('hc-ppl', 'Push Pull Legs', 'Divisão clássica para hipertrofia. Faça os 3 dias uma vez por semana (3x) ou duas vezes (6x) para mais volume. Aumente a carga quando todas as séries chegarem ao topo da faixa de repetições com boa técnica.', false),
  ('hc-upper-lower', 'Superior / Inferior', 'Quatro dias por semana: um dia de superior e um de inferior mais pesados (foco em força) e um de superior e um de inferior com mais repetições (hipertrofia). Exemplo: Seg Superior A, Ter Inferior A, Qui Superior B, Sex Inferior B.', false),
  ('hc-full-body-beginner', 'Corpo Inteiro - Iniciante', 'Três treinos de corpo inteiro por semana em dias não seguidos (ex.: Seg, Qua, Sex). Foco na técnica; termine cada série com 2-3 repetições de reserva.', false),
  ('hc-strength', 'Base de Força', 'Programa de força linear com os principais exercícios com barra. Aumente 2,5 kg (membros superiores) ou 5 kg (membros inferiores) quando completar todas as séries com boa técnica.', false),
  ('hc-fat-loss', 'Circuitos para Emagrecimento', 'Circuitos metabólicos. Faça os exercícios em sequência com pouco descanso; descanse 90 s após o último exercício e repita pelo número de voltas (séries).', false),
  ('hc-hyrox', 'Preparação HYROX', 'Preparação para a prova: um dia de força + estações, um dia de motor (corrida e ergômetros) e uma simulação de prova. Acrescente 1-2 corridas leves por semana se o atleta estiver pronto.', false),
  ('hc-run-5k', 'Corrida - 5 km Iniciante', 'Evolua até correr 5 km. Corridas leves em ritmo de conversa (esforço 4-5/10). Acrescente cerca de 5 minutos à corrida longa a cada semana. Registre os minutos ou repetições com peso 0.', false),
  ('hc-run-10k', 'Corrida - 10 km Intermediário', 'Para quem já corre 5 km com conforto. Um treino de ritmo, um intervalado, uma corrida longa e um treino de força para corredores.', false),
  ('hc-travel', 'Viagem - Sem Equipamento', 'Treinos no quarto de hotel ou ao ar livre, sem equipamento. Use quando o aluno estiver viajando para manter a rotina de treino.', false),
  ('hc2-hiit-express', 'HIIT Expresso 30 min', 'Curto e intenso: 40 s de trabalho / 20 s de descanso. Faça os exercícios em ordem, como circuito; as séries são o número de voltas. Descanse 1-2 min entre as voltas. Aqueça 5 min antes.', false),
  ('hc2-hiit-strength', 'HIIT + Força', 'Dois dias de força e dois de HIIT. Força: controlado e com boa técnica. HIIT: 30 s forte / 30 s leve. Exemplo: Seg Força A, Ter HIIT, Qui Força B, Sáb HIIT.', false),
  ('hc2-hyrox-beginner', 'HYROX Iniciante', 'Primeiro HYROX: aprenda cada estação com cargas leves e construa o condicionamento na corrida. Mantenha as corridas leves e foque em técnica fluida nas estações.', false),
  ('hc2-hyrox-advanced', 'HYROX Avançado - 5 Dias', 'Para atletas competitivos. Dois treinos de corrida, dois de força/estações e uma simulação longa de prova por semana. Anote os tempos das estações toda semana.', false),
  ('hc2-fullbody-2', 'Corpo Inteiro - 2 Dias', 'Para alunos com pouco tempo, treinando duas vezes por semana. Cada treino trabalha o corpo todo. Deixe pelo menos 2 dias entre os treinos.', false),
  ('hc2-ppl-6', 'Push Pull Legs - 6 Dias', 'Divisão de alto volume: cada músculo duas vezes por semana. Os dias A são mais pesados, os dias B têm mais repetições. Exemplo: Push A, Pull A, Legs A, Push B, Pull B, Legs B, descanso.', false),
  ('hc2-body-part-5', 'Divisão por Grupo Muscular - 5 Dias', 'Divisão clássica de musculação, um grupo muscular por dia com volume alto. Exemplo: Seg Peito, Ter Costas, Qua Pernas, Qui Ombros, Sex Braços.', false),
  ('hc2-glutes-legs', 'Foco em Glúteos e Pernas', 'Foco em membros inferiores com dois dias de glúteos/pernas e dois dias mais leves de superior. Exemplo: Seg Glúteos, Ter Superior, Qui Pernas, Sex Superior + Core.', false),
  ('hc2-strength-4', 'Força 4 Dias - Powerbuilding', 'Agachamento, supino, levantamento terra e desenvolvimento têm cada um seu dia pesado, mais acessórios para hipertrofia. Aumente 2,5 kg quando completar todas as séries com boa técnica.', false),
  ('hc2-fat-loss-4', 'Emagrecimento - Força e Condicionamento', 'Mantenha a massa muscular enquanto perde gordura: dois dias de força com descansos curtos e dois dias de condicionamento. Combine com o plano alimentar. Exemplo: Seg, Ter, Qui, Sáb.', false),
  ('hc2-fat-loss-home', 'Emagrecimento em Casa - Sem Equipamento', 'Não precisa de equipamento. Faça cada circuito 3 voltas, com 20 s entre os exercícios e 90 s entre as voltas. Acrescente uma caminhada de 30 min nos dias de descanso.', false),
  ('hc2-muscular-endurance', 'Resistência Muscular', 'Mais repetições e descansos curtos para treinar os músculos a trabalhar por mais tempo sem cansar. Ideal para esportes, base de HYROX e condicionamento geral.', false),
  ('hc2-hybrid', 'Híbrido - Corrida + Força', 'Duas corridas e dois treinos de força de corpo inteiro por semana. Corridas leves de verdade; a força fica pesada com poucas repetições para não cansar demais as pernas.', false),
  ('hc2-functional', 'Treino Funcional', 'Força para o dia a dia: carregar, empurrar, puxar, agachar e girar. Bom para alunos que querem se sentir em forma, se mover bem e evitar lesões.', false),
  ('hc2-mobility-core', 'Mobilidade e Core', 'Dois treinos curtos (25-30 min) para se mover melhor e proteger a coluna. Pode ser somado a qualquer programa nos dias de descanso. Movimente-se devagar e respire.', false),
  ('hc3-ppl-3', 'Push Pull Legs - 3 Dias', 'Divisão clássica com um dia de empurrar, um de puxar e um de pernas. Semana sugerida: Seg Push, Qua Pull, Sex Legs.', true),
  ('hc3-ppl-upper-4', 'Push Pull Legs + Superior - 4 Dias', 'PPL mais um dia extra de membros superiores. Semana sugerida: Seg Push, Ter Pull, Qui Legs, Sáb Superior.', true),
  ('hc3-ppl-full-4', 'Push Pull Legs + Corpo Inteiro - 4 Dias', 'PPL mais um dia de corpo inteiro para treinar cada músculo duas vezes. Semana sugerida: Seg Push, Ter Pull, Qui Legs, Sáb Corpo Inteiro.', true),
  ('hc3-ppl-ul-5', 'Push Pull Legs + Superior/Inferior - 5 Dias', 'Cinco treinos: PPL no início da semana, Superior e Inferior no final. Semana sugerida: Seg Push, Ter Pull, Qua Legs, Sex Superior, Sáb Inferior.', true),
  ('hc3-hybrid-starter', 'Híbrido Iniciante - A/B + 2 Corridas Leves', 'Músculo, força e condicionamento em um só plano. Semana 1: Seg A, Ter Corrida, Qua B, Qui recuperação (descanso ou caminhada leve), Sex A, Sáb Corrida, Dom descanso. Semana 2: B, A, B - continue alternando. As corridas são leves: dá para conversar correndo.', true),
  ('hc3-hybrid-fb-3', 'Híbrido - Corpo Inteiro 3x + 2 Corridas', 'Três treinos de corpo inteiro e duas corridas leves. Semana sugerida: Seg Corpo A, Ter Corrida Leve, Qua Corpo B, Sex Corpo C, Sáb Corrida Longa. Descanso Qui e Dom. A corrida longa deve ser só tão longa quanto a sua base atual permite.', true),
  ('hc3-hybrid-ul-tempo', 'Híbrido - Superior/Inferior + Corrida de Ritmo', 'Quatro treinos de força e duas corridas. Semana sugerida: Seg Superior A + Corrida Leve, Ter Inferior A, Qui Superior B + Corrida de Ritmo, Sáb Inferior B. Descanso Qua, Sex e Dom. Nos dias duplos, separe corrida e musculação por cerca de 6 horas, se possível.', true),
  ('hc3-hybrid-ppl-ul', 'Híbrido - PPL + Superior/Inferior + 2 Corridas', 'Cinco treinos de força e duas corridas leves curtas. Semana sugerida: Seg Push + Corrida Leve, Ter Pull, Qua Legs, Sex Superior + Corrida Leve, Sáb Inferior. Descanso Qui e Dom. Nos dias duplos, separe corrida e musculação por cerca de 6 horas, se possível.', true),
  ('hc3-hybrid-legs-torso', 'Híbrido - Pernas / Tronco / Corpo Inteiro + 3 Corridas', 'Três treinos de força e três corridas leves. Semana sugerida: Seg Pernas, Ter Tronco + Corrida Leve, Qua Corrida Leve, Qui Corpo Inteiro, Sáb Corrida Longa. Descanso Sex e Dom. A corrida longa deve ser só tão longa quanto a sua base permite.', true),
  ('hc3-hybrid-ul-intervals', 'Híbrido - Superior/Inferior + Intervalado', 'Quatro treinos de força e três corridas (uma intervalada). Semana sugerida: Seg Inferior A, Ter Superior A + Corrida Leve, Qua Intervalado, Sex Inferior B, Sáb Superior B + Corrida Leve. Descanso Qui e Dom. Sem sprint no intervalado: forte, mas controlado.', true),
  ('hc3-express-50', 'Corpo Inteiro Expresso 50 min - 5 Treinos', 'Cinco treinos diferentes de corpo inteiro com 50 minutos - faça em ordem, 3 por semana. Cada um: 5 min de aquecimento e depois 3 pares feitos como bi-set (A1 + A2, B1 + B2, C1 + C2): 3 voltas de cada par, cerca de 60 s de descanso após cada exercício. Termine com 4 min de core e 6 min de bike leve (dá para conversar). Pare 1-2 repetições antes da falha.', false),
  ('hc3-glutes-hams', 'Glúteos e Posteriores - 2 Dias', 'Dois treinos de membros inferiores com foco em glúteos (incluindo a lateral do quadril) e posteriores de coxa. Pode substituir os dias de perna de outro plano ou ser somado a um plano de superiores.', true),
  ('hc3-mobility-flow', 'Fluxo de Mobilidade - Superior e Inferior', 'Duas rotinas curtas de mobilidade (15-20 min). Use nos dias de descanso, após o treino ou como aquecimento. Movimente-se devagar, em uma amplitude confortável, sem dor e sem balanço.', false)
) as v(slug, name_pt, description_pt, rules)
where w.slug = v.slug;

-- ---------------------------------------------------------------------------
-- Day titles (HC templates only)
-- ---------------------------------------------------------------------------
update public.template_days d
set title_pt = v.pt
from (values
  ('Push', 'Push - Empurrar'), ('Pull', 'Pull - Puxar'), ('Legs', 'Legs - Pernas'),
  ('Upper A - Strength', 'Superior A - Força'), ('Lower A - Strength', 'Inferior A - Força'),
  ('Upper B - Hypertrophy', 'Superior B - Hipertrofia'), ('Lower B - Hypertrophy', 'Inferior B - Hipertrofia'),
  ('Full Body A', 'Corpo Inteiro A'), ('Full Body B', 'Corpo Inteiro B'), ('Full Body C', 'Corpo Inteiro C'),
  ('Day A', 'Dia A'), ('Day B', 'Dia B'), ('Day C', 'Dia C'),
  ('Circuit 1 - Full Body', 'Circuito 1 - Corpo Inteiro'), ('Circuit 2 - Lower & Core', 'Circuito 2 - Inferiores e Core'),
  ('Conditioning Intervals', 'Intervalado de Condicionamento'), ('Strength & Stations', 'Força e Estações'),
  ('Engine - Run & Erg', 'Motor - Corrida e Ergômetro'), ('Race Simulation', 'Simulação de Prova'),
  ('Easy Run', 'Corrida Leve'), ('Intervals', 'Intervalado'), ('Long Run', 'Corrida Longa'),
  ('Tempo Run', 'Corrida de Ritmo'), ('Runner Strength', 'Força para Corredores'),
  ('Travel A - Strength', 'Viagem A - Força'), ('Travel B - Strength', 'Viagem B - Força'), ('Travel C - HIIT', 'Viagem C - HIIT'),
  ('HIIT A - Full Body', 'HIIT A - Corpo Inteiro'), ('HIIT B - Legs & Core', 'HIIT B - Pernas e Core'),
  ('HIIT C - Machines & Dumbbells', 'HIIT C - Máquinas e Halteres'),
  ('Strength A - Lower', 'Força A - Inferiores'), ('HIIT 1 - Intervals', 'HIIT 1 - Intervalado'),
  ('Strength B - Upper', 'Força B - Superiores'), ('HIIT 2 - Circuit', 'HIIT 2 - Circuito'),
  ('Stations Technique', 'Técnica das Estações'), ('Easy Run + Strength', 'Corrida Leve + Força'),
  ('Mini Simulation', 'Mini Simulação'), ('Threshold Run', 'Corrida no Limiar'), ('Heavy Strength', 'Força Pesada'),
  ('Ergs & Carries', 'Ergômetros e Carregamentos'), ('Long Easy Run', 'Corrida Longa Leve'),
  ('Full Race Simulation', 'Simulação Completa de Prova'),
  ('Push A', 'Push A - Empurrar'), ('Pull A', 'Pull A - Puxar'), ('Legs A', 'Legs A - Pernas'),
  ('Push B', 'Push B - Empurrar'), ('Pull B', 'Pull B - Puxar'), ('Legs B', 'Legs B - Pernas'),
  ('Chest', 'Peito'), ('Back', 'Costas'), ('Shoulders', 'Ombros'), ('Arms', 'Braços'),
  ('Glutes', 'Glúteos'), ('Upper Body', 'Membros Superiores'), ('Upper + Core', 'Superiores + Core'),
  ('Squat Day', 'Dia de Agachamento'), ('Bench Day', 'Dia de Supino'), ('Deadlift Day', 'Dia de Levantamento Terra'),
  ('Press Day', 'Dia de Desenvolvimento'), ('Strength - Lower', 'Força - Inferiores'),
  ('Conditioning - Intervals', 'Condicionamento - Intervalado'), ('Strength - Upper', 'Força - Superiores'),
  ('Conditioning - Long Steady', 'Condicionamento - Contínuo Longo'),
  ('Circuit A', 'Circuito A'), ('Circuit B', 'Circuito B'), ('Circuit C', 'Circuito C'),
  ('Endurance A', 'Resistência A'), ('Engine', 'Motor'), ('Endurance B', 'Resistência B'),
  ('Strength A', 'Força A'), ('Intervals Run', 'Corrida Intervalada'), ('Strength B', 'Força B'),
  ('Functional A', 'Funcional A'), ('Functional B', 'Funcional B'), ('Functional C', 'Funcional C'),
  ('Mobility Flow', 'Fluxo de Mobilidade'), ('Core Stability', 'Estabilidade do Core'),
  ('Push - Chest, Shoulders, Triceps', 'Push - Peito, Ombros, Tríceps'), ('Pull - Back & Biceps', 'Pull - Costas e Bíceps'),
  ('Legs & Core', 'Pernas e Core'), ('Full Body', 'Corpo Inteiro'), ('Lower Body', 'Membros Inferiores'),
  ('Strength A - Full Body', 'Força A - Corpo Inteiro'), ('Strength B - Full Body', 'Força B - Corpo Inteiro'),
  ('Upper A', 'Superior A'), ('Lower A', 'Inferior A'), ('Upper B', 'Superior B'), ('Lower B', 'Inferior B'),
  ('Torso', 'Tronco'), ('Easy Run 1', 'Corrida Leve 1'), ('Easy Run 2', 'Corrida Leve 2'), ('Run Intervals', 'Corrida Intervalada'),
  ('Workout 1 - Dumbbells', 'Treino 1 - Halteres'), ('Workout 2 - Machines', 'Treino 2 - Máquinas'),
  ('Workout 3 - Barbell & Dumbbells', 'Treino 3 - Barra e Halteres'), ('Workout 4 - Single Arm & Leg', 'Treino 4 - Unilateral'),
  ('Workout 5 - Back Focus', 'Treino 5 - Foco em Costas'),
  ('Glutes A - Hip Thrust Focus', 'Glúteos A - Foco em Hip Thrust'), ('Glutes B - Deadlift Focus', 'Glúteos B - Foco em Terra'),
  ('Upper Body Mobility', 'Mobilidade de Superiores'), ('Lower Body Mobility', 'Mobilidade de Inferiores')
) as v(en, pt), public.workout_templates w
where w.id = d.template_id and w.slug is not null and d.title = v.en;

-- ---------------------------------------------------------------------------
-- Copies of a template keep the Portuguese texts.
-- ---------------------------------------------------------------------------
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

    insert into public.workout_templates (trainer_id, name, goal, level, days_per_week, duration_weeks, description, name_pt, description_pt)
    values (auth.uid(), left(coalesce(nullif(trim(p_name), ''), v_template.name || ' (copy)'), 120),
            v_template.goal, v_template.level, v_template.days_per_week, v_template.duration_weeks, v_template.description,
            case when nullif(trim(p_name), '') is null and v_template.name_pt is not null then left(v_template.name_pt || ' (cópia)', 120) end,
            v_template.description_pt)
    returning id into v_new;

    for v_day in select * from public.template_days where template_id = p_template order by position loop
        insert into public.template_days (template_id, title, position, title_pt)
        values (v_new, v_day.title, v_day.position, v_day.title_pt)
        returning id into v_new_day;

        insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group)
        select v_new_day, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group
        from public.template_exercises where template_day_id = v_day.id;
    end loop;

    return v_new;
end;
$$;

revoke all on function public.duplicate_workout_template(uuid, text) from public, anon;
grant execute on function public.duplicate_workout_template(uuid, text) to authenticated;

-- Check: templates_pt should show 37; days_pt over 100.
select
  (select count(*) from public.workout_templates where name_pt is not null) as templates_pt,
  (select count(*) from public.template_days where title_pt is not null) as days_pt;
