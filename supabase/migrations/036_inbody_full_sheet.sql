-- 036: Every value printed on the InBody sheet (InBody 570/770/970), and clients can add their own test.
-- Safe to run more than once.

alter table public.body_assessments
    add column if not exists soft_lean_mass_kg numeric(6,2) check (soft_lean_mass_kg is null or soft_lean_mass_kg between 0 and 300),
    add column if not exists visceral_fat_area_cm2 numeric(6,1) check (visceral_fat_area_cm2 is null or visceral_fat_area_cm2 between 0 and 500),
    add column if not exists ecw_ratio numeric(5,3) check (ecw_ratio is null or ecw_ratio between 0.2 and 0.6),
    add column if not exists intracellular_water_l numeric(6,2) check (intracellular_water_l is null or intracellular_water_l between 0 and 150),
    add column if not exists extracellular_water_l numeric(6,2) check (extracellular_water_l is null or extracellular_water_l between 0 and 100),
    add column if not exists body_cell_mass_kg numeric(6,2) check (body_cell_mass_kg is null or body_cell_mass_kg between 0 and 200),
    add column if not exists smi numeric(5,2) check (smi is null or smi between 0 and 30),
    add column if not exists phase_angle numeric(4,1) check (phase_angle is null or phase_angle between 0 and 20),
    add column if not exists target_weight_kg numeric(6,2) check (target_weight_kg is null or target_weight_kg between 20 and 400),
    add column if not exists weight_control_kg numeric(6,2) check (weight_control_kg is null or weight_control_kg between -150 and 150),
    add column if not exists fat_control_kg numeric(6,2) check (fat_control_kg is null or fat_control_kg between -150 and 150),
    add column if not exists muscle_control_kg numeric(6,2) check (muscle_control_kg is null or muscle_control_kg between -50 and 100),
    add column if not exists lean_right_arm_pct numeric(5,1) check (lean_right_arm_pct is null or lean_right_arm_pct between 0 and 300),
    add column if not exists lean_left_arm_pct numeric(5,1) check (lean_left_arm_pct is null or lean_left_arm_pct between 0 and 300),
    add column if not exists lean_trunk_pct numeric(5,1) check (lean_trunk_pct is null or lean_trunk_pct between 0 and 300),
    add column if not exists lean_right_leg_pct numeric(5,1) check (lean_right_leg_pct is null or lean_right_leg_pct between 0 and 300),
    add column if not exists lean_left_leg_pct numeric(5,1) check (lean_left_leg_pct is null or lean_left_leg_pct between 0 and 300);

-- Clients: add their own tests, and edit or delete the ones they added. Coaches keep full access.
drop policy if exists body_assessments_insert on public.body_assessments;
create policy body_assessments_insert on public.body_assessments
    for insert to authenticated
    with check (created_by = (select auth.uid()) and (client_id = (select auth.uid()) or public.is_trainer_of(client_id)));

drop policy if exists body_assessments_update on public.body_assessments;
create policy body_assessments_update on public.body_assessments
    for update to authenticated
    using (public.is_trainer_of(client_id) or (client_id = (select auth.uid()) and created_by = (select auth.uid())))
    with check (public.is_trainer_of(client_id) or (client_id = (select auth.uid()) and created_by = (select auth.uid())));

drop policy if exists body_assessments_delete on public.body_assessments;
create policy body_assessments_delete on public.body_assessments
    for delete to authenticated
    using (public.is_trainer_of(client_id) or (client_id = (select auth.uid()) and created_by = (select auth.uid())));

-- Sheet photos: clients may upload to and delete from their own folder.
drop policy if exists inbody_files_insert on storage.objects;
create policy inbody_files_insert on storage.objects
    for insert to authenticated
    with check (bucket_id = 'inbody' and (
        public.storage_client_folder(name) = (select auth.uid())
        or public.is_trainer_of(public.storage_client_folder(name))));

drop policy if exists inbody_files_delete on storage.objects;
create policy inbody_files_delete on storage.objects
    for delete to authenticated
    using (bucket_id = 'inbody' and (
        (public.storage_client_folder(name) = (select auth.uid()) and owner_id = (select auth.uid())::text)
        or public.is_trainer_of(public.storage_client_folder(name))));

-- Check: should show 17 (the new columns).
select count(*) as new_columns from information_schema.columns
where table_schema = 'public' and table_name = 'body_assessments'
  and column_name in ('soft_lean_mass_kg','visceral_fat_area_cm2','ecw_ratio','intracellular_water_l','extracellular_water_l',
                      'body_cell_mass_kg','smi','phase_angle','target_weight_kg','weight_control_kg','fat_control_kg','muscle_control_kg',
                      'lean_right_arm_pct','lean_left_arm_pct','lean_trunk_pct','lean_right_leg_pct','lean_left_leg_pct');
