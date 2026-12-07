-- 008: AI support for InBody
-- 1) Extra values printed on the InBody sheet (height, age, sex) that the AI
--    reader fills in and the analysis uses.
-- 2) body_assessment_insights: AI coaching analyses. COACH ONLY - the client
--    never sees these rows (no client read policy).

alter table public.body_assessments
    add column if not exists height_cm numeric(5,1) check (height_cm is null or height_cm between 80 and 250),
    add column if not exists age_years integer check (age_years is null or age_years between 5 and 110),
    add column if not exists sex text check (sex is null or sex in ('male', 'female'));

create table if not exists public.body_assessment_insights (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles(id) on delete cascade,
    assessment_id uuid references public.body_assessments(id) on delete set null,
    created_by uuid not null default auth.uid() references public.profiles(id),
    created_at timestamptz not null default now(),
    content jsonb not null,
    model text
);

create index if not exists body_assessment_insights_client_idx
    on public.body_assessment_insights (client_id, created_at desc);

alter table public.body_assessment_insights enable row level security;

drop policy if exists insights_coach_read on public.body_assessment_insights;
create policy insights_coach_read on public.body_assessment_insights
    for select to authenticated
    using (public.is_trainer_of(client_id));

drop policy if exists insights_coach_insert on public.body_assessment_insights;
create policy insights_coach_insert on public.body_assessment_insights
    for insert to authenticated
    with check (public.is_trainer_of(client_id) and created_by = (select auth.uid()));

drop policy if exists insights_coach_delete on public.body_assessment_insights;
create policy insights_coach_delete on public.body_assessment_insights
    for delete to authenticated
    using (public.is_trainer_of(client_id));
