-- 049: Men / women workout templates.
--   * workout_templates.audience: who an HC template is written for ('men', 'women' or null = everyone).
--   * coach_template_prefs.audience: each coach can mark any template (HC or their own) as
--     'men', 'women' or 'all'. Null = use the template's own value.
-- Safe to run more than once.

alter table public.workout_templates
    add column if not exists audience text check (audience is null or audience in ('men', 'women'));

alter table public.coach_template_prefs
    add column if not exists audience text check (audience is null or audience in ('men', 'women', 'all'));

update public.workout_templates set audience = 'men'
where trainer_id is null and slug in ('hc7-5day-men', 'hc8-men-abcd');

update public.workout_templates set audience = 'women'
where trainer_id is null and slug in ('hc7-5day-women', 'hc8-women-abcde-full', 'hc8-women-glutes-5');

notify pgrst, 'reload schema';

-- Check: 2 for men and 3 for women.
select audience, count(*) from public.workout_templates where audience is not null group by audience;
