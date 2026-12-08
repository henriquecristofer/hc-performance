-- 024: Body assessment by skinfolds (Jackson & Pollock 7 sites) and circumferences.
-- Every coach can use it (no AI). The client can read their own assessments.
-- Safe to run more than once.

create table if not exists public.skinfold_assessments (
    id uuid primary key default gen_random_uuid(),
    trainer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
    client_id uuid not null references public.profiles(id) on delete cascade,
    measured_on date not null default current_date,
    sex text not null check (sex in ('male', 'female')),
    age_years int check (age_years is null or age_years between 5 and 110),
    weight_kg numeric(6,2) check (weight_kg is null or weight_kg between 20 and 400),
    height_cm numeric(5,1) check (height_cm is null or height_cm between 80 and 250),
    -- Skinfolds (mm)
    sf_subscapular numeric(5,1) check (sf_subscapular is null or sf_subscapular between 0 and 100),
    sf_triceps numeric(5,1) check (sf_triceps is null or sf_triceps between 0 and 100),
    sf_biceps numeric(5,1) check (sf_biceps is null or sf_biceps between 0 and 100),
    sf_midaxillary numeric(5,1) check (sf_midaxillary is null or sf_midaxillary between 0 and 100),
    sf_chest numeric(5,1) check (sf_chest is null or sf_chest between 0 and 100),
    sf_abdomen numeric(5,1) check (sf_abdomen is null or sf_abdomen between 0 and 100),
    sf_suprailiac numeric(5,1) check (sf_suprailiac is null or sf_suprailiac between 0 and 100),
    sf_thigh numeric(5,1) check (sf_thigh is null or sf_thigh between 0 and 100),
    -- Circumferences (cm)
    c_shoulder numeric(5,1) check (c_shoulder is null or c_shoulder between 0 and 250),
    c_chest numeric(5,1) check (c_chest is null or c_chest between 0 and 250),
    c_arm numeric(5,1) check (c_arm is null or c_arm between 0 and 100),
    c_waist numeric(5,1) check (c_waist is null or c_waist between 0 and 250),
    c_abdomen numeric(5,1) check (c_abdomen is null or c_abdomen between 0 and 250),
    c_hip numeric(5,1) check (c_hip is null or c_hip between 0 and 250),
    c_thigh numeric(5,1) check (c_thigh is null or c_thigh between 0 and 150),
    c_calf numeric(5,1) check (c_calf is null or c_calf between 0 and 100),
    notes text check (notes is null or length(notes) <= 3000),
    created_at timestamptz not null default now()
);
create index if not exists skinfold_assessments_client_idx on public.skinfold_assessments (client_id, measured_on desc);

alter table public.skinfold_assessments enable row level security;

drop policy if exists skinfold_read on public.skinfold_assessments;
create policy skinfold_read on public.skinfold_assessments for select to authenticated
    using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

drop policy if exists skinfold_write on public.skinfold_assessments;
create policy skinfold_write on public.skinfold_assessments for all to authenticated
    using (public.is_trainer_of(client_id))
    with check (public.is_trainer_of(client_id) and trainer_id = (select auth.uid()));
