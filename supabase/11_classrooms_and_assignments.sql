-- Mi3yar Phase 16: classrooms, membership, and scheduled exam assignments.
-- Apply only in staging after backup and after public.is_staff() exists.
begin;

create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.classroom_members (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  added_by uuid references auth.users(id) on delete set null,
  joined_at timestamptz not null default now(),
  unique(classroom_id,user_id)
);

create table if not exists public.classroom_exam_assignments (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  exam_set_id uuid not null references public.exam_sets(id) on delete cascade,
  starts_at timestamptz,
  ends_at timestamptz,
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at),
  unique(classroom_id,exam_set_id)
);

create index if not exists classroom_members_user_idx
  on public.classroom_members(user_id,classroom_id);
create index if not exists classroom_assignments_classroom_idx
  on public.classroom_exam_assignments(classroom_id);
create index if not exists classroom_assignments_exam_idx
  on public.classroom_exam_assignments(exam_set_id);

alter table public.classrooms enable row level security;
alter table public.classroom_members enable row level security;
alter table public.classroom_exam_assignments enable row level security;

drop policy if exists "mi3yar_classrooms_staff_all" on public.classrooms;
create policy "mi3yar_classrooms_staff_all"
on public.classrooms for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_classroom_members_staff_all" on public.classroom_members;
create policy "mi3yar_classroom_members_staff_all"
on public.classroom_members for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_classroom_members_self_read" on public.classroom_members;
create policy "mi3yar_classroom_members_self_read"
on public.classroom_members for select to authenticated
using (user_id = auth.uid());

drop policy if exists "mi3yar_classroom_assignments_staff_all" on public.classroom_exam_assignments;
create policy "mi3yar_classroom_assignments_staff_all"
on public.classroom_exam_assignments for all to authenticated
using (public.is_staff())
with check (public.is_staff());

-- Members can read assignments belonging to their own classrooms.
drop policy if exists "mi3yar_classroom_assignments_member_read" on public.classroom_exam_assignments;
create policy "mi3yar_classroom_assignments_member_read"
on public.classroom_exam_assignments for select to authenticated
using (
  exists (
    select 1 from public.classroom_members cm
    where cm.classroom_id = classroom_exam_assignments.classroom_id
      and cm.user_id = auth.uid()
  )
);

commit;
