-- 043: Portuguese names for exercises + support for the bulk video import
alter table public.exercises add column if not exists name_pt text;

update public.exercises e
set name_pt = v.name_pt
from (values
  ('Doorway Chest Stretch', 'Alongamento do peitoral e do ombro na porta'),
  ('Straddle Adductor Stretch', 'Alongamento dos Adutores em Posição Sentada com Pernas Abertas'),
  ('Bird Dog', 'Quadrúpede com elevação de braço e perna contralateral'),
  ('Band External Rotation', 'Rotação externa de ombro com faixa elástica'),
  ('Jump Squat', 'Agachamento com Salto'),
  ('Bodyweight Squat', 'Agachamento'),
  ('Burpee', 'Burpees'),
  ('Lateral Band Walk', 'Caminhada Lateral com Faixa de Resistência'),
  ('High Knees', 'Corrida com Joelhos Altos'),
  ('Easy Run', 'Corrida'),
  ('Single-Leg Calf Raise', 'Elevação de Panturrilha em Uma Perna'),
  ('Mountain Climber', 'Escalador de Montanha'),
  ('Push-Up', 'Flexão'),
  ('Skater Jump', 'Patinador'),
  ('Glute Bridge', 'Ponte de Glúteos'),
  ('Box Jump', 'Salto na Caixa'),
  ('Wrist Curl', 'Rosca de punho com barra'),
  ('Incline Dumbbell Curl', 'Rosca Banco Inclinado'),
  ('Dumbbell Curl', 'Rosca com halteres'),
  ('Barbell Curl', 'Rosca Direta com Barra'),
  ('Hammer Curl', 'Rosca martelo'),
  ('Exercise Bike', 'Bike'),
  ('Deadlift', 'Levantamento Terra'),
  ('Lat Pulldown', 'Puxada Alta'),
  ('Inverted Row', 'Remada Invertida'),
  ('Seated Cable Row', 'Remada sentado com cabo pegada fechada'),
  ('Cable Hip Abduction', 'Abdução de quadril com cabo'),
  ('Cable Kickback', 'Gluteos Coice nilateral Polia Baixa'),
  ('Hip Abduction Machine', 'Máquina de Abdução de Quadril'),
  ('Rear Delt Fly', 'Elevação lateral com tronco inclinado'),
  ('Dumbbell Lateral Raise', 'Elevação lateral de braços com halteres'),
  ('Cable Lateral Raise', 'Elevação lateral unilateral com cabo'),
  ('Standing Calf Raise', 'Panturrilhas em Pé'),
  ('Cable Chest Fly', 'Cross over polia Alta'),
  ('Dumbbell Fly', 'Crucifixo com halteres'),
  ('Close-Grip Bench Press', 'Supino com pegada fechada'),
  ('Machine Chest Press', 'Supino na máquina'),
  ('Front Squat', 'Agachamento Frontal'),
  ('Hack Squat', 'Agachamento na Máquina Hack'),
  ('Dumbbell Reverse Lunge', 'Avanço com Halteres para Trás'),
  ('Reverse Lunge', 'Avanço Invertido'),
  ('Leg Press', 'Leg Press Horizontal'),
  ('Dumbbell Romanian Deadlift', 'Levantamento terra romeno com halteres'),
  ('Sumo Deadlift', 'Levantamento Terra Sumô'),
  ('Romanian Deadlift', 'Peso muerto piernas rígidas con barra'),
  ('Face Pull', 'Face Pull'),
  ('Barbell Row', 'Remada com barra'),
  ('Reverse Pec Deck', 'Voador na Máquina para Deltoides Posteriores'),
  ('Overhead Dumbbell Triceps Extension', 'Tríceps Francês com Halter Bilateral'),
  ('Overhead Cable Triceps Extension', 'Tríceps francês na polia com corda'),
  ('Bench Dip', 'Tríceps no Banco')
) as v(name, name_pt)
where e.trainer_id is null and lower(e.name) = lower(v.name) and e.name_pt is null;

notify pgrst, 'reload schema';

-- check: should list built-in exercises with Portuguese names
select name, name_pt from public.exercises where name_pt is not null order by name limit 20;
