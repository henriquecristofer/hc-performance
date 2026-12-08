-- 025: Welcome guide per client (editable by the coach, printable as PDF, visible to the client when published),
-- and each coach's own default template.
-- Safe to run more than once.

create table if not exists public.welcome_guides (
    client_id uuid primary key references public.profiles(id) on delete cascade,
    trainer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
    title text not null check (length(title) between 1 and 200),
    subtitle text check (subtitle is null or length(subtitle) <= 300),
    sections jsonb not null default '[]'::jsonb
        check (jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) <= 30 and length(sections::text) <= 60000),
    published boolean not null default false,
    updated_at timestamptz not null default now()
);

alter table public.welcome_guides enable row level security;

drop policy if exists welcome_guides_read on public.welcome_guides;
create policy welcome_guides_read on public.welcome_guides for select to authenticated
    using ((client_id = (select auth.uid()) and published) or public.is_trainer_of(client_id));

drop policy if exists welcome_guides_write on public.welcome_guides;
create policy welcome_guides_write on public.welcome_guides for all to authenticated
    using (public.is_trainer_of(client_id))
    with check (public.is_trainer_of(client_id) and trainer_id = (select auth.uid()));

-- The coach's own template (used to start new guides).
create table if not exists public.welcome_templates (
    trainer_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
    subtitle text check (subtitle is null or length(subtitle) <= 300),
    sections jsonb not null default '[]'::jsonb
        check (jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) <= 30 and length(sections::text) <= 60000),
    updated_at timestamptz not null default now()
);

alter table public.welcome_templates enable row level security;

drop policy if exists welcome_templates_own on public.welcome_templates;
create policy welcome_templates_own on public.welcome_templates for all to authenticated
    using (trainer_id = (select auth.uid()))
    with check (trainer_id = (select auth.uid()) and public.is_trainer());
