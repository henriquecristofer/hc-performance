-- 038: Coach removes a client for good (from the ⋮ menu on "My clients").
-- The link coach <-> client is deleted, so the coach loses access to the client and the client
-- disappears from every list. Future calendar workouts are removed too, so no more reminders.
-- An app-account client keeps their own login and history (they can be invited again).
-- Safe to run more than once.

create or replace function public.remove_client(p_client uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not exists (select 1 from public.trainer_clients where trainer_id = auth.uid() and client_id = p_client) then
        raise exception 'Client not found';
    end if;
    begin
        delete from public.scheduled_workouts
        where client_id = p_client and scheduled_date >= (now() at time zone 'Asia/Qatar')::date;
    exception when foreign_key_violation then null; -- keep them if something still points to them
    end;
    delete from public.trainer_clients where trainer_id = auth.uid() and client_id = p_client;
end;
$$;
revoke all on function public.remove_client(uuid) from public, anon;
grant execute on function public.remove_client(uuid) to authenticated;

-- Check: should show 1.
select count(*) as remove_client_ready from pg_proc where proname = 'remove_client';
