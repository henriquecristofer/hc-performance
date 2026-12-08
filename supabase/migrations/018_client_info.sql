-- 018: Client info card (coach only): name, phone, email, birth date, emergency contact, health notes.
-- The login email is shown read-only (it is the client's login and can only be changed by the client).
-- Safe to run more than once.

create table if not exists public.client_info (
    trainer_id uuid not null references public.profiles(id) on delete cascade,
    client_id uuid not null references public.profiles(id) on delete cascade,
    phone text check (phone is null or length(phone) <= 40),
    email text check (email is null or length(email) <= 200),
    birth_date date,
    emergency_contact text check (emergency_contact is null or length(emergency_contact) <= 200),
    health_notes text check (health_notes is null or length(health_notes) <= 3000),
    updated_at timestamptz not null default now(),
    primary key (trainer_id, client_id)
);

alter table public.client_info enable row level security;
drop policy if exists client_info_coach on public.client_info;
create policy client_info_coach on public.client_info
    for select to authenticated
    using (trainer_id = (select auth.uid()) and public.is_trainer_of(client_id));

-- Read everything about one client (coach only).
create or replace function public.get_client_info(p_client uuid)
returns table (full_name text, login_email text, member_since timestamptz, is_managed boolean,
               phone text, email text, birth_date date, emergency_contact text, health_notes text)
language plpgsql stable security definer set search_path = public as $$
begin
    if not public.is_trainer_of(p_client) then raise exception 'Client not found'; end if;
    return query
    select p.full_name, u.email::text, p.created_at, p.is_managed,
           ci.phone, ci.email, ci.birth_date, ci.emergency_contact, ci.health_notes
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.client_info ci on ci.client_id = p.id and ci.trainer_id = auth.uid()
    where p.id = p_client;
end;
$$;

-- Save the client's info (and name).
create or replace function public.save_client_info(p_client uuid, p_name text, p_phone text, p_email text,
                                                   p_birth date, p_emergency text, p_health text)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not public.is_trainer_of(p_client) then raise exception 'Client not found'; end if;
    if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'Name is required'; end if;

    update public.profiles set full_name = left(trim(p_name), 120) where id = p_client;

    insert into public.client_info (trainer_id, client_id, phone, email, birth_date, emergency_contact, health_notes, updated_at)
    values (auth.uid(), p_client,
            nullif(left(trim(coalesce(p_phone, '')), 40), ''),
            nullif(left(lower(trim(coalesce(p_email, ''))), 200), ''),
            p_birth,
            nullif(left(trim(coalesce(p_emergency, '')), 200), ''),
            nullif(left(trim(coalesce(p_health, '')), 3000), ''),
            now())
    on conflict (trainer_id, client_id) do update set
        phone = excluded.phone, email = excluded.email, birth_date = excluded.birth_date,
        emergency_contact = excluded.emergency_contact, health_notes = excluded.health_notes, updated_at = now();
end;
$$;

revoke all on function public.get_client_info(uuid) from public, anon;
revoke all on function public.save_client_info(uuid, text, text, text, date, text, text) from public, anon;
grant execute on function public.get_client_info(uuid) to authenticated;
grant execute on function public.save_client_info(uuid, text, text, text, date, text, text) to authenticated;
