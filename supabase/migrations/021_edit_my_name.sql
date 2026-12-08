-- 021: Anyone (coach or client) can change their own name in the app.
-- Safe to run more than once.

create or replace function public.update_my_name(p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare v_name text := left(trim(coalesce(p_name, '')), 120);
begin
    if auth.uid() is null then raise exception 'Sign in again'; end if;
    if length(v_name) = 0 then raise exception 'Name is required'; end if;
    update public.profiles set full_name = v_name where id = auth.uid();
    return v_name;
end;
$$;
revoke all on function public.update_my_name(text) from public, anon;
grant execute on function public.update_my_name(text) to authenticated;
