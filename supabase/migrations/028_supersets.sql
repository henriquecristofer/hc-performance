-- 028: Supersets / combined sets.
-- Exercises with the same letter (A, B, C...) on the same day are done together, one after the other,
-- resting only after the last exercise of the group.
-- Safe to run more than once.

alter table public.workout_exercises add column if not exists superset_group text;
alter table public.template_exercises add column if not exists superset_group text;

alter table public.workout_exercises drop constraint if exists workout_exercises_superset_group_check;
alter table public.workout_exercises add constraint workout_exercises_superset_group_check
    check (superset_group is null or superset_group ~ '^[A-H]$');
alter table public.template_exercises drop constraint if exists template_exercises_superset_group_check;
alter table public.template_exercises add constraint template_exercises_superset_group_check
    check (superset_group is null or superset_group ~ '^[A-H]$');

-- ---------------------------------------------------------------------------
-- Copy functions now keep the superset letter.
-- ---------------------------------------------------------------------------
create or replace function public.apply_workout_template(p_template uuid, p_client uuid, p_name text default null, p_level text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    v_template public.workout_templates%rowtype;
    v_level text;
    v_program uuid;
    v_day record;
    v_new_day uuid;
begin
    if not public.is_trainer_of(p_client) then
        raise exception 'Client not found';
    end if;

    select * into v_template from public.workout_templates
    where id = p_template and (trainer_id is null or trainer_id = auth.uid());
    if not found then
        raise exception 'Template not found';
    end if;

    v_level := coalesce(p_level,
        (select level from public.trainer_clients where trainer_id = auth.uid() and client_id = p_client),
        'Intermediate');
    if v_level not in ('Beginner', 'Intermediate', 'Advanced') then
        raise exception 'Invalid level';
    end if;

    insert into public.programs (trainer_id, client_id, name)
    values (auth.uid(), p_client, left(coalesce(nullif(trim(p_name), ''), v_template.name), 120))
    returning id into v_program;

    for v_day in select * from public.template_days where template_id = p_template order by position loop
        insert into public.workout_days (program_id, title, position)
        values (v_program, v_day.title, v_day.position)
        returning id into v_new_day;

        insert into public.workout_exercises (workout_day_id, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group)
        select v_new_day,
            coalesce(case when v_level <> 'Intermediate' then v.to_exercise end, te.exercise_id),
            te.position,
            case
                when not adjustable then te.sets
                when v_level = 'Beginner' and te.sets >= 3 then te.sets - 1
                when v_level = 'Advanced' and te.position <= 2 and te.sets between 2 and 3 then te.sets + 1
                else te.sets
            end,
            case when adjustable then public.level_reps(te.reps, v_level) else te.reps end,
            case when adjustable and v_level = 'Beginner' and te.rest_seconds >= 60 then te.rest_seconds + 30 else te.rest_seconds end,
            te.instructions,
            te.superset_group
        from (
            select t.*, (t.reps ~ '^\d+(-\d+)?$' and coalesce(e.muscle_group, '') <> 'Conditioning') as adjustable
            from public.template_exercises t
            join public.exercises e on e.id = t.exercise_id
            where t.template_day_id = v_day.id
        ) te
        left join public.exercise_variations v on v.from_exercise = te.exercise_id and v.level = v_level;
    end loop;

    return v_program;
end;
$$;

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

    insert into public.workout_templates (trainer_id, name, goal, level, days_per_week, duration_weeks, description)
    values (auth.uid(), left(coalesce(nullif(trim(p_name), ''), v_template.name || ' (copy)'), 120),
            v_template.goal, v_template.level, v_template.days_per_week, v_template.duration_weeks, v_template.description)
    returning id into v_new;

    for v_day in select * from public.template_days where template_id = p_template order by position loop
        insert into public.template_days (template_id, title, position)
        values (v_new, v_day.title, v_day.position)
        returning id into v_new_day;

        insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group)
        select v_new_day, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group
        from public.template_exercises where template_day_id = v_day.id;
    end loop;

    return v_new;
end;
$$;

create or replace function public.save_program_as_template(p_program uuid, p_name text, p_goal text default 'General Fitness')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    v_program public.programs%rowtype;
    v_new uuid;
    v_day record;
    v_new_day uuid;
    v_days int;
begin
    select * into v_program from public.programs where id = p_program and trainer_id = auth.uid();
    if not found then
        raise exception 'Program not found';
    end if;

    select count(*) into v_days from public.workout_days where program_id = p_program;

    insert into public.workout_templates (trainer_id, name, goal, level, days_per_week)
    values (auth.uid(), left(coalesce(nullif(trim(p_name), ''), v_program.name), 120),
            coalesce(nullif(trim(p_goal), ''), 'General Fitness'), 'Intermediate', nullif(least(v_days, 7), 0))
    returning id into v_new;

    for v_day in select * from public.workout_days where program_id = p_program order by position loop
        insert into public.template_days (template_id, title, position)
        values (v_new, v_day.title, v_day.position)
        returning id into v_new_day;

        insert into public.template_exercises (template_day_id, exercise_id, position, sets, reps, rest_seconds, instructions, superset_group)
        select v_new_day, exercise_id, position, sets, reps, coalesce(rest_seconds, 90), instructions, superset_group
        from public.workout_exercises where workout_day_id = v_day.id;
    end loop;

    return v_new;
end;
$$;

revoke all on function public.apply_workout_template(uuid, uuid, text, text) from public, anon;
revoke all on function public.duplicate_workout_template(uuid, text) from public, anon;
revoke all on function public.save_program_as_template(uuid, text, text) from public, anon;
grant execute on function public.apply_workout_template(uuid, uuid, text, text) to authenticated;
grant execute on function public.duplicate_workout_template(uuid, text) to authenticated;
grant execute on function public.save_program_as_template(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- "Full Body Express 50 min": its pairs become real supersets (1+2 = A, 3+4 = B, 5+6 = C).
-- ---------------------------------------------------------------------------
update public.template_exercises te
set superset_group = case when te.position <= 2 then 'A' when te.position <= 4 then 'B' else 'C' end,
    instructions = nullif(regexp_replace(coalesce(te.instructions, ''), '^[ABC][12]( - superset with [ABC]2)?\.?\s*(- )?', ''), '')
from public.template_days d
join public.workout_templates w on w.id = d.template_id
where te.template_day_id = d.id and w.slug = 'hc3-express-50' and te.position <= 6;

-- Check: should show 30 (5 workouts x 6 exercises in supersets).
select count(*) as superset_exercises from public.template_exercises where superset_group is not null;
