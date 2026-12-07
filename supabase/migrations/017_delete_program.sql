-- 017: Let the coach delete a client's program.
-- Deletes the program, its days, exercises and calendar entries.
-- Workouts already done stay in the client's history (they just lose the link to the deleted day).
-- Safe to run more than once.

create or replace function public.delete_program(p_program uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
    select client_id into v_client from public.programs
    where id = p_program and trainer_id = auth.uid();
    if v_client is null or not public.is_trainer_of(v_client) then raise exception 'Program not found'; end if;

    update public.workout_sessions set workout_day_id = null
    where workout_day_id in (select id from public.workout_days where program_id = p_program);

    delete from public.programs where id = p_program;  -- days, exercises and calendar entries cascade
end;
$$;

revoke all on function public.delete_program(uuid) from public, anon;
grant execute on function public.delete_program(uuid) to authenticated;
