-- 051: Only the administrator (Henrique) manages coaches and the shared HC content.
--   * admin_remove_coach(coach, move_to): the coach loses coach access. Their clients, programs,
--     client records, own exercises, templates and supplements move to another coach (default: the
--     administrator), so no client data or workout history is lost. The person's account stays
--     (as a normal user without a coach); their brand page and sign-up links are removed.
--   * Videos on the built-in HC exercises: only the administrator can add, change or remove them.
--     Each coach still manages videos on their own exercises.
-- Safe to run more than once.

-- Videos on exercises -------------------------------------------------------------
drop policy if exists media_insert on public.exercise_media;
create policy media_insert on public.exercise_media
    for insert to authenticated
    with check (public.is_trainer() and exists (
        select 1 from public.exercises e
        where e.id = exercise_id and (e.trainer_id = (select auth.uid()) or (e.trainer_id is null and public.is_admin()))));

drop policy if exists media_update on public.exercise_media;
create policy media_update on public.exercise_media
    for update to authenticated
    using (public.is_trainer() and exists (
        select 1 from public.exercises e
        where e.id = exercise_id and (e.trainer_id = (select auth.uid()) or (e.trainer_id is null and public.is_admin()))))
    with check (public.is_trainer());

drop policy if exists media_delete on public.exercise_media;
create policy media_delete on public.exercise_media
    for delete to authenticated
    using (public.is_trainer() and exists (
        select 1 from public.exercises e
        where e.id = exercise_id and (e.trainer_id = (select auth.uid()) or (e.trainer_id is null and public.is_admin()))));

-- Remove a coach -------------------------------------------------------------------
create or replace function public.admin_remove_coach(p_coach uuid, p_move_to uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_admin uuid := public.default_coach_id();
    v_to uuid := coalesce(p_move_to, public.default_coach_id());
    v_clients int;
begin
    if not public.is_admin() then raise exception 'Not allowed'; end if;
    if p_coach = v_admin then raise exception 'The administrator cannot be removed.'; end if;
    if not exists (select 1 from public.profiles where id = p_coach and role = 'trainer') then
        raise exception 'Coach not found';
    end if;
    if v_to = p_coach or not exists (select 1 from public.profiles where id = v_to and role = 'trainer') then
        raise exception 'Choose another coach to receive the clients.';
    end if;

    -- Clients: move the links (a client already with the new coach keeps that link).
    select count(*) into v_clients from public.trainer_clients where trainer_id = p_coach;
    update public.trainer_clients set trainer_id = v_to
    where trainer_id = p_coach
      and client_id not in (select client_id from public.trainer_clients where trainer_id = v_to);
    delete from public.trainer_clients where trainer_id = p_coach;

    -- Programs and client records follow the clients.
    update public.programs set trainer_id = v_to where trainer_id = p_coach;
    delete from public.client_info c where c.trainer_id = p_coach
        and exists (select 1 from public.client_info o where o.trainer_id = v_to and o.client_id = c.client_id);
    update public.client_info set trainer_id = v_to where trainer_id = p_coach;
    update public.health_questionnaires set trainer_id = v_to where trainer_id = p_coach;
    update public.session_packages set trainer_id = v_to where trainer_id = p_coach;
    update public.skinfold_assessments set trainer_id = v_to where trainer_id = p_coach;
    update public.welcome_guides set trainer_id = v_to where trainer_id = p_coach;
    update public.class_logs set trainer_id = v_to where trainer_id = p_coach;
    delete from public.whatsapp_reminders where trainer_id = p_coach;

    -- Their own library (programs may use these exercises).
    update public.exercises set trainer_id = v_to where trainer_id = p_coach;
    update public.workout_templates set trainer_id = v_to where trainer_id = p_coach;
    update public.coach_supplements set trainer_id = v_to where trainer_id = p_coach;

    -- Personal coach settings and sign-up links.
    delete from public.client_invites where trainer_id = p_coach;
    delete from public.coach_template_prefs where trainer_id = p_coach;
    delete from public.welcome_templates where trainer_id = p_coach;
    delete from public.coach_brand where trainer_id = p_coach;

    -- No longer a coach.
    update public.profiles set role = 'student' where id = p_coach;
    insert into public.coach_requests (user_id, status, decided_at) values (p_coach, 'declined', now())
    on conflict (user_id) do update set status = 'declined', decided_at = now();

    return jsonb_build_object('clients_moved', v_clients, 'moved_to', v_to);
end;
$$;

revoke all on function public.admin_remove_coach(uuid, uuid) from public, anon;
grant execute on function public.admin_remove_coach(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';

-- Check: should say true.
select exists (select 1 from pg_proc where proname = 'admin_remove_coach') as remove_coach_ready;
