-- Mi3yar Phase 10: structured exam builder
-- Apply only after a fresh backup and successful staging tests.
begin;

create table if not exists public.exam_sets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  course_id uuid references public.courses(id) on delete set null,
  duration_minutes integer not null default 60 check (duration_minutes between 1 and 300),
  question_count integer not null default 20 check (question_count between 1 and 200),
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_set_questions (
  id uuid primary key default gen_random_uuid(),
  exam_set_id uuid not null references public.exam_sets(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  unique(exam_set_id, question_id),
  unique(exam_set_id, sort_order)
);

create index if not exists exam_sets_course_idx on public.exam_sets(course_id);
create index if not exists exam_set_questions_exam_idx on public.exam_set_questions(exam_set_id,sort_order);

alter table public.exam_sets enable row level security;
alter table public.exam_set_questions enable row level security;

drop policy if exists "mi3yar_exam_sets_read" on public.exam_sets;
create policy "mi3yar_exam_sets_read"
on public.exam_sets for select to anon, authenticated
using (is_published or public.is_staff());

drop policy if exists "mi3yar_exam_sets_manage" on public.exam_sets;
create policy "mi3yar_exam_sets_manage"
on public.exam_sets for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_exam_questions_read" on public.exam_set_questions;
create policy "mi3yar_exam_questions_read"
on public.exam_set_questions for select to anon, authenticated
using (
  public.is_staff() or exists (
    select 1 from public.exam_sets es
    where es.id = exam_set_id and es.is_published
  )
);

drop policy if exists "mi3yar_exam_questions_manage" on public.exam_set_questions;
create policy "mi3yar_exam_questions_manage"
on public.exam_set_questions for all to authenticated
using (public.is_staff())
with check (public.is_staff());

commit;
