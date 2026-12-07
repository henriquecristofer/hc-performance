-- HC Performance 003: client invitations.
-- Coaches create single-use invite codes; athletes accept them to link to the coach.
-- Safe to run more than once. Run in Supabase > SQL Editor.

create table if not exists public.client_invites (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references public.profiles(id),
  used_at timestamptz,
  revoked boolean not null default false
);

alter table public.client_invites enable row level security;

-- Coaches see and revoke only their own invites. Creating and accepting go
-- through the functions below, never through direct inserts.
drop policy if exists invites_read on public.client_invites;
create policy invites_read on public.client_invites
  for select to authenticated
  using (trainer_id = (select auth.uid()));

drop policy if exists invites_revoke on public.client_invites;
create policy invites_revoke on public.client_invites
  for update to authenticated
  using (trainer_id = (select auth.uid()) and used_at is null)
  with check (trainer_id = (select auth.uid()) and used_at is null);

-- Coach: create an invite and return its code.
create or replace function public.create_client_invite()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if not public.is_trainer() then
    raise exception 'Only coach accounts can create invites';
  end if;

  -- Limit open invites to avoid abuse.
  if (select count(*) from public.client_invites
      where trainer_id = auth.uid() and used_at is null and not revoked and expires_at > now()) >= 50 then
    raise exception 'Too many open invites. Revoke unused invites first.';
  end if;

  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.client_invites where code = v_code);
  end loop;

  insert into public.client_invites (trainer_id, code) values (auth.uid(), v_code);
  return v_code;
end;
$$;

-- Athlete: accept an invite. Returns the coach's name.
create or replace function public.accept_client_invite(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.client_invites%rowtype;
  v_name text;
begin
  if v_uid is null then
    raise exception 'Please sign in first';
  end if;

  if (select role from public.profiles where id = v_uid) is distinct from 'student' then
    raise exception 'Only athlete accounts can accept invites';
  end if;

  select * into v_invite
  from public.client_invites
  where code = upper(trim(p_code))
  for update;

  if not found or v_invite.revoked or v_invite.used_at is not null or v_invite.expires_at < now() then
    raise exception 'Invalid or expired invite code';
  end if;

  insert into public.trainer_clients (trainer_id, client_id, status)
  values (v_invite.trainer_id, v_uid, 'active')
  on conflict (trainer_id, client_id) do update set status = 'active';

  update public.client_invites
  set used_by = v_uid, used_at = now()
  where id = v_invite.id;

  select full_name into v_name from public.profiles where id = v_invite.trainer_id;
  return coalesce(nullif(v_name, ''), 'your coach');
end;
$$;

-- Coach: activate or deactivate one of their clients.
-- An inactive client keeps their data but the coach loses access to it.
create or replace function public.set_client_status(p_client uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_status not in ('active', 'inactive') then
    raise exception 'Invalid status';
  end if;

  update public.trainer_clients
  set status = p_status
  where trainer_id = auth.uid() and client_id = p_client;

  if not found then
    raise exception 'Client not found';
  end if;
end;
$$;

-- The coach must be able to read names of inactive clients too, to reactivate them.
drop policy if exists profile_read_linked on public.profiles;
create policy profile_read_linked on public.profiles
  for select to authenticated
  using (exists (
    select 1 from public.trainer_clients tc
    where tc.trainer_id = (select auth.uid()) and tc.client_id = profiles.id
  ));

revoke all on function public.create_client_invite() from public, anon;
revoke all on function public.accept_client_invite(text) from public, anon;
revoke all on function public.set_client_status(uuid, text) from public, anon;
grant execute on function public.create_client_invite() to authenticated;
grant execute on function public.accept_client_invite(text) to authenticated;
grant execute on function public.set_client_status(uuid, text) to authenticated;
