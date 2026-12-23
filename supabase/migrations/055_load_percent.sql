-- 055: Load as a percentage of the client's estimated max (1RM) per exercise in the program.
-- Safe to run more than once. Empty = no percentage (as before).
alter table public.workout_exercises add column if not exists load_pct numeric(4,1);
alter table public.workout_exercises drop constraint if exists workout_exercises_load_pct_check;
alter table public.workout_exercises add constraint workout_exercises_load_pct_check check (load_pct is null or load_pct between 20 and 120);

-- Check: should list 1 row.
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'workout_exercises' and column_name = 'load_pct';
