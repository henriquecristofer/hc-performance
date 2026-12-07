-- HC Performance 006: training calendar (scheduled workouts).
-- Safe to run more than once. Existing data is NOT changed.
-- Run in Supabase > SQL Editor.

create table if not exists public.scheduled_workouts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete cascade,
  workout_day_id uuid not null references public.workout_days(id) on delete cascade,
  scheduled_date date not null,
  notes text check (length(notes) <= 500),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists scheduled_workouts_client_date_idx on public.scheduled_workouts (client_id, scheduled_date);
create index if not exists scheduled_workouts_program_idx on public.scheduled_workouts (program_id);

alter table public.scheduled_workouts enable row level security;

-- Athletes see their own calendar; coaches see their clients' calendars.
drop policy if exists schedule_read on public.scheduled_workouts;
create policy schedule_read on public.scheduled_workouts for select to authenticated
  using (client_id = (select auth.uid()) or public.is_trainer_of(client_id));

-- Only the coach who owns the program can change the calendar.
drop policy if exists schedule_write on public.scheduled_workouts;
create policy schedule_write on public.scheduled_workouts for all to authenticated
  using (
    public.is_trainer_of(client_id) and exists (
      select 1 from public.programs p
      where p.id = program_id and p.client_id = scheduled_workouts.client_id and p.trainer_id = (select auth.uid())
    )
  )
  with check (
    public.is_trainer_of(client_id) and exists (
      select 1 from public.programs p
      join public.workout_days d on d.program_id = p.id
      where p.id = program_id and d.id = workout_day_id
        and p.client_id = scheduled_workouts.client_id and p.trainer_id = (select auth.uid())
    )
  );

-- Schedule a whole program: its days are placed in order on the chosen weekdays,
-- repeating for p_weeks weeks. Weekdays: 1 = Monday ... 7 = Sunday.
-- With p_replace, this program's existing entries from p_start on are removed first.
create or replace function public.schedule_program(
  p_program uuid,
  p_start date,
  p_weeks int,
  p_weekdays int[],
  p_replace boolean default true
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_program public.programs%rowtype;
  v_days uuid[];
  v_date date;
  v_end date;
  v_index int := 0;
  v_count int := 0;
begin
  select * into v_program from public.programs where id = p_program and trainer_id = auth.uid();
  if not found or not public.is_trainer_of(v_program.client_id) then
    raise exception 'Program not found';
  end if;
  if p_start is null or p_weeks is null or p_weeks not between 1 and 52 then
    raise exception 'Choose between 1 and 52 weeks';
  end if;
  if p_weekdays is null or cardinality(p_weekdays) = 0
     or exists (select 1 from unnest(p_weekdays) w where w not between 1 and 7) then
    raise exception 'Choose at least one training day of the week';
  end if;

  select array_agg(id order by position, title) into v_days
  from public.workout_days where program_id = p_program;
  if v_days is null then
    raise exception 'This program has no workout days yet';
  end if;

  if p_replace then
    delete from public.scheduled_workouts where program_id = p_program and scheduled_date >= p_start;
  end if;

  v_end := p_start + (p_weeks * 7) - 1;
  v_date := p_start;
  while v_date <= v_end loop
    if extract(isodow from v_date)::int = any (p_weekdays) then
      insert into public.scheduled_workouts (client_id, program_id, workout_day_id, scheduled_date, created_by)
      values (v_program.client_id, p_program, v_days[(v_index % cardinality(v_days)) + 1], v_date, auth.uid());
      v_index := v_index + 1;
      v_count := v_count + 1;
    end if;
    v_date := v_date + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.schedule_program(uuid, date, int, int[], boolean) from public, anon;
grant execute on function public.schedule_program(uuid, date, int, int[], boolean) to authenticated;
