-- 034: Supplement library: each coach can add their own supplements (besides the built-in list).
-- Safe to run more than once.

create table if not exists public.coach_supplements (
    id uuid primary key default gen_random_uuid(),
    trainer_id uuid not null references public.profiles(id) on delete cascade,
    emoji text not null default '💊' check (length(emoji) <= 16),
    name text not null check (length(trim(name)) between 1 and 80),
    what text check (what is null or length(what) <= 600),
    dose text check (dose is null or length(dose) <= 120),
    timing text check (timing is null or length(timing) <= 120),
    caution text check (caution is null or length(caution) <= 300),
    created_at timestamptz not null default now()
);
create index if not exists coach_supplements_trainer_idx on public.coach_supplements (trainer_id);

alter table public.coach_supplements enable row level security;

-- The coach manages their own; their active clients can read them (to see what was recommended).
drop policy if exists coach_supplements_read on public.coach_supplements;
create policy coach_supplements_read on public.coach_supplements for select to authenticated
    using (trainer_id = (select auth.uid()) or exists (
        select 1 from public.trainer_clients tc
        where tc.trainer_id = coach_supplements.trainer_id and tc.client_id = (select auth.uid()) and tc.status = 'active'));
drop policy if exists coach_supplements_write on public.coach_supplements;
create policy coach_supplements_write on public.coach_supplements for all to authenticated
    using (trainer_id = (select auth.uid()) and public.is_trainer())
    with check (trainer_id = (select auth.uid()) and public.is_trainer());

grant select, insert, update, delete on public.coach_supplements to authenticated;

-- Check: should show 0 (no custom supplements yet).
select count(*) as my_supplements from public.coach_supplements;
