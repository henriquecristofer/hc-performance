-- 010: Session packages (coach only) and weekly check-ins with progress photos.

-- ===========================================================================
-- 1) Session packages: "12 sessions, 4 left". Coach only (prices are private).
-- ===========================================================================
create table if not exists public.session_packages (
    id uuid primary key default gen_random_uuid(),
    trainer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
    client_id uuid not null references public.profiles(id) on delete cascade,
    name text not null default 'Package' check (length(name) between 1 and 120),
    total_sessions int not null check (total_sessions between 1 and 500),
    used_before int not null default 0 check (used_before >= 0), -- sessions already used before the app
    starts_on date not null default current_date,
    expires_on date,
    price numeric(10,2) check (price is null or price >= 0),
    currency text not null default 'QAR' check (length(currency) between 1 and 8),
    notes text check (notes is null or length(notes) <= 2000),
    status text not null default 'active' check (status in ('active', 'closed')),
    created_at timestamptz not null default now(),
    check (used_before <= total_sessions)
);
create index if not exists session_packages_client_idx on public.session_packages (client_id, status, created_at desc);

create table if not exists public.package_usage (
    id uuid primary key default gen_random_uuid(),
    package_id uuid not null references public.session_packages(id) on delete cascade,
    session_id uuid unique references public.workout_sessions(id) on delete set null,
    used_on date not null default current_date,
    note text check (note is null or length(note) <= 300),
    created_at timestamptz not null default now()
);
create index if not exists package_usage_package_idx on public.package_usage (package_id, used_on desc);

alter table public.session_packages enable row level security;
alter table public.package_usage enable row level security;

drop policy if exists session_packages_coach on public.session_packages;
create policy session_packages_coach on public.session_packages
    for all to authenticated
    using (trainer_id = (select auth.uid()) and public.is_trainer_of(client_id))
    with check (trainer_id = (select auth.uid()) and public.is_trainer_of(client_id));

drop policy if exists package_usage_coach on public.package_usage;
create policy package_usage_coach on public.package_usage
    for all to authenticated
    using (exists (select 1 from public.session_packages p
                   where p.id = package_id and p.trainer_id = (select auth.uid()) and public.is_trainer_of(p.client_id)))
    with check (exists (select 1 from public.session_packages p
                   where p.id = package_id and p.trainer_id = (select auth.uid()) and public.is_trainer_of(p.client_id)));

-- When the coach finishes an in-person session, count it on the client's active package.
create or replace function public.count_session_on_package()
returns trigger language plpgsql security definer set search_path = public as $$
declare
    v_package uuid;
begin
    if new.completed_at is null or new.logged_by is null or new.logged_by = new.client_id then
        return new;
    end if;
    if exists (select 1 from public.package_usage where session_id = new.id) then
        return new;
    end if;

    select p.id into v_package
    from public.session_packages p
    where p.client_id = new.client_id
      and p.trainer_id = new.logged_by
      and p.status = 'active'
      and p.starts_on <= (new.completed_at at time zone 'utc')::date
      and p.used_before + (select count(*) from public.package_usage u where u.package_id = p.id) < p.total_sessions
    order by p.created_at
    limit 1;

    if v_package is not null then
        insert into public.package_usage (package_id, session_id, used_on)
        values (v_package, new.id, (new.completed_at at time zone 'utc')::date)
        on conflict (session_id) do nothing;
    end if;
    return new;
end;
$$;

drop trigger if exists workout_sessions_count_package on public.workout_sessions;
create trigger workout_sessions_count_package
    after insert or update of completed_at on public.workout_sessions
    for each row execute function public.count_session_on_package();

revoke all on function public.count_session_on_package() from public, anon, authenticated;

-- ===========================================================================
-- 2) Weekly check-ins: the client (or the coach, in person) answers once a week.
-- ===========================================================================
create table if not exists public.weekly_checkins (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles(id) on delete cascade,
    week_start date not null, -- Monday of the week
    created_by uuid not null default auth.uid() references public.profiles(id),
    weight_kg numeric(6,2) check (weight_kg is null or weight_kg between 20 and 400),
    sleep int check (sleep is null or sleep between 1 and 5),
    energy int check (energy is null or energy between 1 and 5),
    stress int check (stress is null or stress between 1 and 5),
    nutrition int check (nutrition is null or nutrition between 1 and 5),
    wins text check (wins is null or length(wins) <= 2000),
    struggles text check (struggles is null or length(struggles) <= 2000),
    questions text check (questions is null or length(questions) <= 2000),
    photo_front text check (photo_front is null or length(photo_front) <= 300),
    photo_side text check (photo_side is null or length(photo_side) <= 300),
    photo_back text check (photo_back is null or length(photo_back) <= 300),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (client_id, week_start)
);
create index if not exists weekly_checkins_client_idx on public.weekly_checkins (client_id, week_start desc);

alter table public.weekly_checkins enable row level security;

drop policy if exists weekly_checkins_access on public.weekly_checkins;
create policy weekly_checkins_access on public.weekly_checkins
    for all to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id))
    with check (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

-- Private bucket for progress photos: "<client_id>/<file>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists progress_photos_read on storage.objects;
create policy progress_photos_read on storage.objects
    for select to authenticated
    using (bucket_id = 'progress-photos' and (
        public.storage_client_folder(name) = (select auth.uid())
        or public.is_trainer_of(public.storage_client_folder(name))));

drop policy if exists progress_photos_insert on storage.objects;
create policy progress_photos_insert on storage.objects
    for insert to authenticated
    with check (bucket_id = 'progress-photos' and (
        public.storage_client_folder(name) = (select auth.uid())
        or public.is_trainer_of(public.storage_client_folder(name))));

drop policy if exists progress_photos_update on storage.objects;
create policy progress_photos_update on storage.objects
    for update to authenticated
    using (bucket_id = 'progress-photos' and (
        public.storage_client_folder(name) = (select auth.uid())
        or public.is_trainer_of(public.storage_client_folder(name))));

drop policy if exists progress_photos_delete on storage.objects;
create policy progress_photos_delete on storage.objects
    for delete to authenticated
    using (bucket_id = 'progress-photos' and (
        public.storage_client_folder(name) = (select auth.uid())
        or public.is_trainer_of(public.storage_client_folder(name))));
