-- 007: InBody / body composition assessments
-- The coach records each InBody test for a client (values typed from the
-- printed sheet) and can attach a photo or PDF of the sheet.
-- The client can see their own assessments; only the coach can write.

create table if not exists public.body_assessments (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles(id) on delete cascade,
    measured_on date not null default current_date,
    created_by uuid not null default auth.uid() references public.profiles(id),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- Body composition
    weight_kg numeric(6,2) check (weight_kg is null or weight_kg between 20 and 400),
    skeletal_muscle_kg numeric(6,2) check (skeletal_muscle_kg is null or skeletal_muscle_kg between 0 and 200),
    body_fat_kg numeric(6,2) check (body_fat_kg is null or body_fat_kg between 0 and 300),
    body_fat_pct numeric(5,2) check (body_fat_pct is null or body_fat_pct between 0 and 80),
    fat_free_mass_kg numeric(6,2) check (fat_free_mass_kg is null or fat_free_mass_kg between 0 and 300),
    total_body_water_l numeric(6,2) check (total_body_water_l is null or total_body_water_l between 0 and 200),
    protein_kg numeric(6,2) check (protein_kg is null or protein_kg between 0 and 100),
    minerals_kg numeric(6,2) check (minerals_kg is null or minerals_kg between 0 and 50),
    bmi numeric(5,2) check (bmi is null or bmi between 5 and 100),
    visceral_fat_level numeric(4,1) check (visceral_fat_level is null or visceral_fat_level between 0 and 30),
    bmr_kcal integer check (bmr_kcal is null or bmr_kcal between 300 and 6000),
    inbody_score integer check (inbody_score is null or inbody_score between 0 and 120),
    waist_hip_ratio numeric(4,2) check (waist_hip_ratio is null or waist_hip_ratio between 0.3 and 2),
    -- Segmental lean mass (kg)
    lean_right_arm_kg numeric(5,2) check (lean_right_arm_kg is null or lean_right_arm_kg between 0 and 30),
    lean_left_arm_kg numeric(5,2) check (lean_left_arm_kg is null or lean_left_arm_kg between 0 and 30),
    lean_trunk_kg numeric(5,2) check (lean_trunk_kg is null or lean_trunk_kg between 0 and 100),
    lean_right_leg_kg numeric(5,2) check (lean_right_leg_kg is null or lean_right_leg_kg between 0 and 60),
    lean_left_leg_kg numeric(5,2) check (lean_left_leg_kg is null or lean_left_leg_kg between 0 and 60),
    notes text check (notes is null or length(notes) <= 5000),
    -- Photo/PDF of the printed sheet, in the private "inbody" storage bucket
    report_path text check (report_path is null or length(report_path) <= 300)
);

create index if not exists body_assessments_client_date_idx
    on public.body_assessments (client_id, measured_on desc);

alter table public.body_assessments enable row level security;

drop policy if exists body_assessments_read on public.body_assessments;
create policy body_assessments_read on public.body_assessments
    for select to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

drop policy if exists body_assessments_insert on public.body_assessments;
create policy body_assessments_insert on public.body_assessments
    for insert to authenticated
    with check (public.is_trainer_of(client_id) and created_by = (select auth.uid()));

drop policy if exists body_assessments_update on public.body_assessments;
create policy body_assessments_update on public.body_assessments
    for update to authenticated
    using (public.is_trainer_of(client_id))
    with check (public.is_trainer_of(client_id));

drop policy if exists body_assessments_delete on public.body_assessments;
create policy body_assessments_delete on public.body_assessments
    for delete to authenticated
    using (public.is_trainer_of(client_id));

-- ---------------------------------------------------------------------------
-- Private storage bucket for InBody sheets. Files live at "<client_id>/<file>".
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inbody', 'inbody', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

-- Client id from the first folder of a storage path (null if not a uuid).
create or replace function public.storage_client_folder(p_name text)
returns uuid language sql immutable set search_path = public as $$
    select case
        when split_part(p_name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then split_part(p_name, '/', 1)::uuid
    end
$$;

drop policy if exists inbody_files_read on storage.objects;
create policy inbody_files_read on storage.objects
    for select to authenticated
    using (bucket_id = 'inbody' and (
        public.storage_client_folder(name) = (select auth.uid())
        or public.is_trainer_of(public.storage_client_folder(name))));

drop policy if exists inbody_files_insert on storage.objects;
create policy inbody_files_insert on storage.objects
    for insert to authenticated
    with check (bucket_id = 'inbody' and public.is_trainer_of(public.storage_client_folder(name)));

drop policy if exists inbody_files_delete on storage.objects;
create policy inbody_files_delete on storage.objects
    for delete to authenticated
    using (bucket_id = 'inbody' and public.is_trainer_of(public.storage_client_folder(name)));
