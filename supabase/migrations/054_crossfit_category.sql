-- 054: Move the box WODs (hcx-*) from HYROX to their own "CrossFit" category in the library.
-- Safe to run more than once. Programs already given to clients do not change.
update public.workout_templates set goal = 'CrossFit' where trainer_id is null and slug like 'hcx-%';

-- Check: should list the 5 box WOD templates with goal CrossFit.
select slug, goal from public.workout_templates where slug like 'hcx-%' order by slug;
