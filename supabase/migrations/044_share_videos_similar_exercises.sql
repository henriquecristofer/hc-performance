-- 044: give built-in exercises without a video the video of a very similar exercise.
-- Only adds where the target has no video yet, so it is safe to run again.
insert into public.exercise_media (exercise_id, kind, storage_path, external_url, sort_order)
select t.id, m.kind, m.storage_path, m.external_url, m.sort_order
from (values
  ('Warm-up Jog', 'Easy Run'),
  ('Cool-down Jog', 'Easy Run'),
  ('Tempo Run', 'Easy Run'),
  ('Long Run', 'Easy Run'),
  ('Run Intervals', 'Easy Run'),
  ('Assault Bike Sprint', 'Stationary Bike Sprint'),
  ('Step-Back Burpee', 'Burpee'),
  ('Band Hamstring Stretch', 'Lying Hamstring Stretch'),
  ('Dumbbell Walking Lunge', 'Dumbbell Lunge'),
  ('Split Squat', 'Deep Split Squat'),
  ('Bulgarian Split Squat', 'Barbell Bulgarian Split Squat'),
  ('Dumbbell Step-Up', 'Barbell Step-Up'),
  ('Leg Extension', 'Single-Leg Leg Extension'),
  ('Dumbbell Skull Crusher', 'Decline Dumbbell Skull Crusher'),
  ('Triceps Rope Pushdown', 'Triceps Bar Pushdown'),
  ('Dumbbell Floor Press', 'Barbell Floor Press'),
  ('Incline Dumbbell Press', 'Incline Hammer Dumbbell Press'),
  ('One-Arm Dumbbell Row', 'Neutral-Grip Bent-Over Dumbbell Row'),
  ('Chest-Supported Dumbbell Row', '45-Degree Incline Row'),
  ('Goblet Squat', 'Banded Kettlebell Goblet Squat'),
  ('Cable Hip Extension', 'Standing Lever Hip Extension')
) as v(target, source)
join public.exercises t on t.trainer_id is null and lower(t.name) = lower(v.target)
join lateral (
  select s.id from public.exercises s
  where lower(s.name) = lower(v.source)
    and exists (select 1 from public.exercise_media x where x.exercise_id = s.id)
  order by (s.trainer_id is null) desc limit 1
) s on true
join public.exercise_media m on m.exercise_id = s.id
where not exists (select 1 from public.exercise_media e where e.exercise_id = t.id);

-- check: how many exercises in current workouts still have no video
select count(distinct we.exercise_id) as sem_video
from public.workout_exercises we
where not exists (select 1 from public.exercise_media m where m.exercise_id = we.exercise_id);
