-- 033: Nutrition targets (calories and macros), a simple daily food log and supplements.
-- Safe to run more than once. Existing nutrition plans keep working (new fields start empty).

alter table public.nutrition_plans add column if not exists calories int check (calories is null or calories between 800 and 8000);
alter table public.nutrition_plans add column if not exists protein_g int check (protein_g is null or protein_g between 0 and 600);
alter table public.nutrition_plans add column if not exists carbs_g int check (carbs_g is null or carbs_g between 0 and 1200);
alter table public.nutrition_plans add column if not exists fat_g int check (fat_g is null or fat_g between 0 and 400);
alter table public.nutrition_plans add column if not exists goal text check (goal is null or goal in ('lose', 'maintain', 'gain'));

-- Supplements chosen by the coach: [{"id": "creatine", "dose": "5 g", "timing": "any time"}, ...] (ids from the app's list).
alter table public.nutrition_plans add column if not exists supplements jsonb not null default '[]'::jsonb;
alter table public.nutrition_plans drop constraint if exists nutrition_plans_supplements_check;
alter table public.nutrition_plans add constraint nutrition_plans_supplements_check
    check (jsonb_typeof(supplements) = 'array' and jsonb_array_length(supplements) <= 20);

-- Foods eaten that day: [{"id": "chicken-breast", "g": 150}, ...] (ids from the app's food list).
alter table public.nutrition_days add column if not exists foods jsonb not null default '[]'::jsonb;
alter table public.nutrition_days drop constraint if exists nutrition_days_foods_check;
alter table public.nutrition_days add constraint nutrition_days_foods_check
    check (jsonb_typeof(foods) = 'array' and jsonb_array_length(foods) <= 80);

-- Check: should list the new columns.
select column_name from information_schema.columns
where table_schema = 'public' and table_name in ('nutrition_plans', 'nutrition_days')
  and column_name in ('calories', 'protein_g', 'carbs_g', 'fat_g', 'goal', 'foods', 'supplements')
order by column_name;
