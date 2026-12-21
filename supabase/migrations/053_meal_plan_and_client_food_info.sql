-- 053: Meal plan (coach builds meal by meal), client food info (both can fill in)
--      and a daily note from the client ("what I ate off-plan / questions").
-- Safe to run more than once. Run in Supabase > SQL Editor.

-- 1) Meal plan on the nutrition plan:
--    [{"name": "Café da manhã", "time": "07:00", "items": [{"id": "egg", "g": 100}, {"text": "café sem açúcar"}], "note": "..."}]
alter table public.nutrition_plans add column if not exists meals jsonb not null default '[]'::jsonb;
alter table public.nutrition_plans drop constraint if exists nutrition_plans_meals_check;
alter table public.nutrition_plans add constraint nutrition_plans_meals_check
    check (jsonb_typeof(meals) = 'array' and jsonb_array_length(meals) <= 8 and length(meals::text) <= 30000);

-- 2) Client's daily note to the coach.
alter table public.nutrition_days add column if not exists note text;
alter table public.nutrition_days drop constraint if exists nutrition_days_note_check;
alter table public.nutrition_days add constraint nutrition_days_note_check check (note is null or length(note) <= 1000);

-- 3) Client food info: what the client likes, does not eat, routine. Client AND coach can edit.
alter table public.nutrition_profiles add column if not exists likes text;
alter table public.nutrition_profiles add column if not exists dislikes text;
alter table public.nutrition_profiles add column if not exists routine text;
alter table public.nutrition_profiles add column if not exists meals_per_day int;
alter table public.nutrition_profiles add column if not exists updated_by uuid references public.profiles(id);
alter table public.nutrition_profiles drop constraint if exists nutrition_profiles_sizes_check;
alter table public.nutrition_profiles add constraint nutrition_profiles_sizes_check check (
    (preferences is null or length(preferences) <= 1000) and (allergies is null or length(allergies) <= 1000)
    and (restrictions is null or length(restrictions) <= 1000) and (likes is null or length(likes) <= 1000)
    and (dislikes is null or length(dislikes) <= 1000) and (routine is null or length(routine) <= 1000)
    and (meals_per_day is null or meals_per_day between 1 and 8));

drop policy if exists nutrition_profile_insert on public.nutrition_profiles;
create policy nutrition_profile_insert on public.nutrition_profiles for insert to authenticated
    with check (client_id = (select auth.uid()) or public.is_trainer_of(client_id));
drop policy if exists nutrition_profile_update on public.nutrition_profiles;
create policy nutrition_profile_update on public.nutrition_profiles for update to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id))
    with check (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

-- Check: should list 7 rows.
select table_name, column_name from information_schema.columns
where table_schema = 'public'
  and ((table_name = 'nutrition_plans' and column_name = 'meals')
    or (table_name = 'nutrition_days' and column_name = 'note')
    or (table_name = 'nutrition_profiles' and column_name in ('likes', 'dislikes', 'routine', 'meals_per_day', 'updated_by')))
order by table_name, column_name;
