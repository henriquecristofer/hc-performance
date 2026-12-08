-- 027: Each coach's brand (logo + Instagram, used on the PDFs and in the app for their clients)
--      and a public page for the Instagram bio (/c/<address>).
-- Safe to run more than once.

create table if not exists public.coach_brand (
    trainer_id uuid primary key references public.profiles(id) on delete cascade,
    instagram text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
    logo_path text check (logo_path is null or length(logo_path) <= 300),
    slug text unique check (slug is null or slug ~ '^[a-z0-9-]{3,40}$'),
    headline text check (headline is null or length(headline) <= 120),
    bio text check (bio is null or length(bio) <= 1500),
    services text check (services is null or length(services) <= 1500),
    whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{6,15}$'),
    published boolean not null default false,
    updated_at timestamptz not null default now()
);

alter table public.coach_brand enable row level security;

-- A coach reads and edits only their own row. Clients and visitors use the functions below.
drop policy if exists coach_brand_read on public.coach_brand;
create policy coach_brand_read on public.coach_brand for select to authenticated
    using (trainer_id = (select auth.uid()));
drop policy if exists coach_brand_insert on public.coach_brand;
create policy coach_brand_insert on public.coach_brand for insert to authenticated
    with check (trainer_id = (select auth.uid()) and public.is_trainer());
drop policy if exists coach_brand_update on public.coach_brand;
create policy coach_brand_update on public.coach_brand for update to authenticated
    using (trainer_id = (select auth.uid()) and public.is_trainer())
    with check (trainer_id = (select auth.uid()));

-- Henrique (the first coach) starts with his Instagram and the address /c/henrique.
insert into public.coach_brand (trainer_id, instagram, slug)
select public.default_coach_id(), 'ohenriquecristofer', 'henrique'
where public.default_coach_id() is not null
on conflict (trainer_id) do nothing;

-- Brand to show: for a coach, their own; for a client, their coach's.
-- p_client: the client a coach is printing for (optional).
create or replace function public.brand_for(p_client uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
    v_me uuid := auth.uid();
    v_coach uuid;
    b public.coach_brand%rowtype;
begin
    if v_me is null then
        return null;
    end if;
    if p_client is not null and p_client <> v_me then
        if not public.is_trainer_of(p_client) then
            return null;
        end if;
        v_coach := v_me;
    elsif public.is_trainer() then
        v_coach := v_me;
    else
        select tc.trainer_id into v_coach from public.trainer_clients tc
        where tc.client_id = v_me and tc.status = 'active'
        order by tc.created_at limit 1;
    end if;
    if v_coach is null then
        return null;
    end if;
    select * into b from public.coach_brand where trainer_id = v_coach;
    return jsonb_build_object('coach_id', v_coach, 'instagram', b.instagram, 'logo_path', b.logo_path);
end;
$$;
revoke all on function public.brand_for(uuid) from public, anon;
grant execute on function public.brand_for(uuid) to authenticated;

-- Public page: only what the coach chose to publish.
create or replace function public.public_coach_page(p_slug text)
returns jsonb
language sql stable security definer set search_path = public
as $$
    select jsonb_build_object(
        'coach_id', b.trainer_id, 'name', p.full_name, 'instagram', b.instagram, 'logo_path', b.logo_path,
        'headline', b.headline, 'bio', b.bio, 'services', b.services, 'whatsapp', b.whatsapp)
    from public.coach_brand b
    join public.profiles p on p.id = b.trainer_id
    where b.slug = lower(trim(p_slug)) and b.published and p.role = 'trainer';
$$;
revoke all on function public.public_coach_page(text) from public;
grant execute on function public.public_coach_page(text) to anon, authenticated;

-- Logo files: public bucket (logos are shown on public pages and PDFs). Path "<coach id>/<file>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-logos', 'brand-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
    set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists brand_logos_insert on storage.objects;
create policy brand_logos_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'brand-logos' and public.is_trainer()
        and split_part(name, '/', 1) = (select auth.uid())::text);
drop policy if exists brand_logos_delete on storage.objects;
create policy brand_logos_delete on storage.objects for delete to authenticated
    using (bucket_id = 'brand-logos' and split_part(name, '/', 1) = (select auth.uid())::text);

-- Check: should show Henrique's row with instagram 'ohenriquecristofer' and slug 'henrique'.
select trainer_id, instagram, slug, published from public.coach_brand;
