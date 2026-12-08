-- 030: WhatsApp reminders for tomorrow's workouts (the coach sends them with one tap).
-- Safe to run more than once.

-- Coach settings: when the reminder list is shown and the message text.
alter table public.coach_brand add column if not exists reminder_time time not null default '20:00';
alter table public.coach_brand add column if not exists reminder_message text
    check (reminder_message is null or length(reminder_message) <= 1000);

-- Which reminders were already sent (one per client per workout date).
create table if not exists public.whatsapp_reminders (
    trainer_id uuid not null references public.profiles(id) on delete cascade,
    client_id uuid not null references public.profiles(id) on delete cascade,
    workout_date date not null,
    sent_at timestamptz not null default now(),
    primary key (trainer_id, client_id, workout_date)
);

alter table public.whatsapp_reminders enable row level security;
drop policy if exists whatsapp_reminders_coach on public.whatsapp_reminders;
create policy whatsapp_reminders_coach on public.whatsapp_reminders for all to authenticated
    using (trainer_id = (select auth.uid()) and public.is_trainer_of(client_id))
    with check (trainer_id = (select auth.uid()) and public.is_trainer_of(client_id));

grant select, insert, update, delete on public.whatsapp_reminders to authenticated;

-- Check: should show 20:00:00 for your account.
select reminder_time from public.coach_brand;
