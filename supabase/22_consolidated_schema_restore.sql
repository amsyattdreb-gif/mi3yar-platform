-- MI3YAR PHASE 35: CONSOLIDATED ADDITIVE SCHEMA RESTORE
-- Purpose: restore application tables absent from a partially migrated project.
-- Preconditions: existing base tables profiles, criteria, subcriteria, sources,
-- questions, attempts, audit_log; existing public.is_staff() helper; auth schema.
-- This script is additive and idempotent by reusing reviewed project migrations.
-- It does NOT delete application rows. Still review and take a backup before production.
-- Run once in Supabase SQL Editor. If it errors, the transaction rolls back in full.

DO $$
BEGIN
  IF to_regclass('public.profiles') IS NULL
     OR to_regclass('public.criteria') IS NULL
     OR to_regclass('public.subcriteria') IS NULL
     OR to_regclass('public.sources') IS NULL
     OR to_regclass('public.questions') IS NULL
     OR to_regclass('public.attempts') IS NULL
     OR to_regclass('public.audit_log') IS NULL
     OR to_regprocedure('public.is_staff()') IS NULL THEN
    RAISE EXCEPTION 'Base Mi3yar schema is incomplete. No changes applied; restore the base schema first.';
  END IF;
END $$;

BEGIN;


-- >>> supabase/05_question_review_workflow.sql
-- Mi3yar Phase 3: question draft/review workflow
-- Additive migration. Back up before applying.
begin;

create table if not exists public.question_drafts (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  question_text text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  correct_option character(1) not null check (correct_option in ('A','B','C','D')),
  explanation_correct text not null,
  feedback_a text not null,
  feedback_b text not null,
  feedback_c text not null,
  feedback_d text not null,
  source_page text,
  source_excerpt text,
  criterion_id uuid references public.criteria(id) on delete set null,
  subcriterion_id uuid references public.subcriteria(id) on delete set null,
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now()
);

create index if not exists question_drafts_source_idx on public.question_drafts(source_id);
create index if not exists question_drafts_status_idx on public.question_drafts(review_status);

alter table public.question_drafts enable row level security;

drop policy if exists "mi3yar_question_drafts_staff_read" on public.question_drafts;
create policy "mi3yar_question_drafts_staff_read"
on public.question_drafts for select to authenticated
using (public.is_staff());

drop policy if exists "mi3yar_question_drafts_staff_insert" on public.question_drafts;
create policy "mi3yar_question_drafts_staff_insert"
on public.question_drafts for insert to authenticated
with check (public.is_staff() and created_by = auth.uid());

drop policy if exists "mi3yar_question_drafts_staff_update" on public.question_drafts;
create policy "mi3yar_question_drafts_staff_update"
on public.question_drafts for update to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_question_drafts_staff_delete" on public.question_drafts;
create policy "mi3yar_question_drafts_staff_delete"
on public.question_drafts for delete to authenticated
using (public.is_staff());

-- Approval is intentionally a separate human action in the application.
-- This migration does not publish or insert any question automatically.

commit;

-- <<< supabase/05_question_review_workflow.sql


-- >>> supabase/06_admin_catalog.sql
-- Mi3yar Phase 5: specialty catalog
-- Additive migration; take a backup before applying.
begin;

create table if not exists public.specialties (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.specialties enable row level security;

drop policy if exists "mi3yar_specialties_read" on public.specialties;
create policy "mi3yar_specialties_read"
on public.specialties for select to anon, authenticated
using (is_active or public.is_staff());

drop policy if exists "mi3yar_specialties_manage" on public.specialties;
create policy "mi3yar_specialties_manage"
on public.specialties for all to authenticated
using (public.is_staff())
with check (public.is_staff());

-- Read access for staff directory is restricted to authenticated staff.
drop policy if exists "mi3yar_profiles_staff_directory" on public.profiles;
create policy "mi3yar_profiles_staff_directory"
on public.profiles for select to authenticated
using (public.is_staff());

commit;

-- <<< supabase/06_admin_catalog.sql


-- >>> supabase/07_courses_access_plans.sql
-- Mi3yar Phase 6: courses, units and access entitlements
-- Take a fresh backup and test this migration in a staging project first.
begin;

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  specialty_id uuid references public.specialties(id) on delete set null,
  code text not null unique,
  title text not null,
  description text,
  access_level text not null default 'free' check (access_level in ('free','premium')),
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.course_units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  sort_order integer not null default 1,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(course_id, sort_order)
);

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  duration_days integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','active','expired','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

insert into public.subscription_plans(code,name,description,duration_days)
values
 ('free','مجاني','الوصول إلى المقررات المجانية',null),
 ('premium','مميز','الوصول إلى المحتوى المميز عند تفعيل الاشتراك',30)
on conflict (code) do nothing;

create index if not exists courses_specialty_idx on public.courses(specialty_id);
create index if not exists course_units_course_idx on public.course_units(course_id,sort_order);
create index if not exists user_subscriptions_user_status_idx on public.user_subscriptions(user_id,status);

alter table public.courses enable row level security;
alter table public.course_units enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.user_subscriptions enable row level security;

create or replace function public.has_active_premium()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_subscriptions us
    join public.subscription_plans sp on sp.id = us.plan_id
    where us.user_id = auth.uid()
      and us.status = 'active'
      and sp.code = 'premium'
      and (us.starts_at is null or us.starts_at <= now())
      and (us.ends_at is null or us.ends_at > now())
  );
$$;

drop policy if exists "mi3yar_courses_read" on public.courses;
create policy "mi3yar_courses_read"
on public.courses for select to anon, authenticated
using (is_published and (access_level = 'free' or public.has_active_premium()) or public.is_staff());

drop policy if exists "mi3yar_courses_manage" on public.courses;
create policy "mi3yar_courses_manage"
on public.courses for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_course_units_read" on public.course_units;
create policy "mi3yar_course_units_read"
on public.course_units for select to anon, authenticated
using (
  public.is_staff() or exists (
    select 1 from public.courses c
    where c.id = course_id and c.is_published
      and (c.access_level = 'free' or public.has_active_premium())
  )
);

drop policy if exists "mi3yar_course_units_manage" on public.course_units;
create policy "mi3yar_course_units_manage"
on public.course_units for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_plans_read" on public.subscription_plans;
create policy "mi3yar_plans_read"
on public.subscription_plans for select to anon, authenticated
using (is_active or public.is_staff());

drop policy if exists "mi3yar_plans_manage" on public.subscription_plans;
create policy "mi3yar_plans_manage"
on public.subscription_plans for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_user_subscriptions_read" on public.user_subscriptions;
create policy "mi3yar_user_subscriptions_read"
on public.user_subscriptions for select to authenticated
using (user_id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_user_subscriptions_manage" on public.user_subscriptions;
create policy "mi3yar_user_subscriptions_manage"
on public.user_subscriptions for all to authenticated
using (public.is_staff())
with check (public.is_staff());

commit;

-- <<< supabase/07_courses_access_plans.sql


-- >>> supabase/08_approve_question_draft.sql
-- Mi3yar Phase 9: safe approval of a question draft into questions.
-- Requires 05_question_review_workflow.sql and public.is_staff().
-- Apply to staging first after a fresh backup.
begin;

create or replace function public.approve_question_draft(
  p_draft_id uuid,
  p_review_notes text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  d public.question_drafts%rowtype;
  new_question_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Not authorized to approve question drafts';
  end if;

  select * into d
  from public.question_drafts
  where id = p_draft_id
  for update;

  if not found then
    raise exception 'Question draft not found';
  end if;

  if d.review_status <> 'pending' then
    raise exception 'Question draft has already been reviewed';
  end if;

  insert into public.questions (
    source_id, source_page, source_excerpt, criterion_id, subcriterion_id,
    question_text, option_a, option_b, option_c, option_d, correct_option,
    explanation_correct, feedback_a, feedback_b, feedback_c, feedback_d,
    difficulty, status
  ) values (
    d.source_id, d.source_page, d.source_excerpt, d.criterion_id, d.subcriterion_id,
    d.question_text, d.option_a, d.option_b, d.option_c, d.option_d, d.correct_option,
    d.explanation_correct, d.feedback_a, d.feedback_b, d.feedback_c, d.feedback_d,
    d.difficulty, 'draft'
  )
  returning id into new_question_id;

  update public.question_drafts
  set review_status = 'approved',
      reviewer_id = auth.uid(),
      reviewed_at = now(),
      review_notes = p_review_notes
  where id = p_draft_id;

  return new_question_id;
end;
$$;

revoke all on function public.approve_question_draft(uuid,text) from public;
grant execute on function public.approve_question_draft(uuid,text) to authenticated;

commit;

-- <<< supabase/08_approve_question_draft.sql


-- >>> supabase/09_exam_builder.sql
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

-- <<< supabase/09_exam_builder.sql


-- >>> supabase/10_timed_exam_attempts.sql
-- Mi3yar Phase 11: timed exam attempts, private answers, server-side grading.
-- Back up and test in a staging Supabase project before production.
begin;

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_set_id uuid not null references public.exam_sets(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  status text not null default 'in_progress' check (status in ('in_progress','submitted','expired')),
  score integer,
  total_questions integer not null check (total_questions > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.exam_attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  selected_option character(1) not null check (selected_option in ('A','B','C','D')),
  answered_at timestamptz not null default now(),
  unique(attempt_id,question_id)
);

create index if not exists exam_attempts_user_idx on public.exam_attempts(user_id,created_at desc);
create index if not exists exam_attempt_answers_attempt_idx on public.exam_attempt_answers(attempt_id);

alter table public.exam_attempts enable row level security;
alter table public.exam_attempt_answers enable row level security;

drop policy if exists "mi3yar_exam_attempts_own_read" on public.exam_attempts;
create policy "mi3yar_exam_attempts_own_read"
on public.exam_attempts for select to authenticated
using (user_id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_exam_answers_own_read" on public.exam_attempt_answers;
create policy "mi3yar_exam_answers_own_read"
on public.exam_attempt_answers for select to authenticated
using (exists (
  select 1 from public.exam_attempts ea
  where ea.id = attempt_id and (ea.user_id = auth.uid() or public.is_staff())
));

create or replace function public.start_exam_attempt(p_exam_set_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.exam_sets%rowtype;
  attempt_id uuid;
  q_count integer;
  question_payload jsonb;
  deadline timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into e from public.exam_sets
  where id = p_exam_set_id and is_published = true;
  if not found then raise exception 'Exam is not available'; end if;

  if e.course_id is not null
     and exists (select 1 from public.courses c where c.id=e.course_id and c.access_level='premium')
     and not public.has_active_premium()
     and not public.is_staff() then
    raise exception 'Premium subscription required';
  end if;

  select count(*) into q_count
  from public.exam_set_questions esq
  join public.questions q on q.id = esq.question_id and q.status = 'published'
  where esq.exam_set_id = e.id;

  if q_count = 0 then raise exception 'Exam has no published questions'; end if;
  if q_count > e.question_count then
    raise exception 'Exam contains more questions than its configured target';
  end if;

  deadline := now() + make_interval(mins => e.duration_minutes);

  insert into public.exam_attempts(exam_set_id,user_id,ends_at,total_questions)
  values(e.id,auth.uid(),deadline,q_count)
  returning id into attempt_id;

  select jsonb_agg(jsonb_build_object(
    'id',q.id,
    'question_text',q.question_text,
    'option_a',q.option_a,
    'option_b',q.option_b,
    'option_c',q.option_c,
    'option_d',q.option_d
  ) order by esq.sort_order)
  into question_payload
  from public.exam_set_questions esq
  join public.questions q on q.id=esq.question_id and q.status='published'
  where esq.exam_set_id=e.id;

  return jsonb_build_object(
    'attempt_id',attempt_id,
    'ends_at',deadline,
    'questions',coalesce(question_payload,'[]'::jsonb)
  );
end;
$$;

create or replace function public.submit_exam_answer(
  p_attempt_id uuid,
  p_question_id uuid,
  p_selected_option text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.exam_attempts%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if upper(p_selected_option) not in ('A','B','C','D') then
    raise exception 'Invalid selected option';
  end if;

  select * into a from public.exam_attempts
  where id=p_attempt_id and user_id=auth.uid()
  for update;
  if not found then raise exception 'Attempt not found'; end if;
  if a.status <> 'in_progress' or a.submitted_at is not null then
    raise exception 'Attempt is already submitted';
  end if;
  if now() > a.ends_at then
    update public.exam_attempts set status='expired',submitted_at=now()
    where id=a.id;
    raise exception 'Exam time has expired';
  end if;
  if not exists (
    select 1 from public.exam_set_questions
    where exam_set_id=a.exam_set_id and question_id=p_question_id
  ) then raise exception 'Question does not belong to this exam'; end if;

  insert into public.exam_attempt_answers(attempt_id,question_id,selected_option)
  values(a.id,p_question_id,upper(p_selected_option))
  on conflict(attempt_id,question_id) do update
    set selected_option=excluded.selected_option,answered_at=now();

  return jsonb_build_object('saved',true);
end;
$$;

create or replace function public.finish_exam_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a public.exam_attempts%rowtype;
  final_score integer;
  total integer;
  answer_payload jsonb;
  final_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into a from public.exam_attempts
  where id=p_attempt_id and user_id=auth.uid()
  for update;
  if not found then raise exception 'Attempt not found'; end if;

  if a.submitted_at is null then
    final_status := case when now() > a.ends_at then 'expired' else 'submitted' end;
    select count(*) into total
    from public.exam_set_questions esq
    join public.questions q on q.id=esq.question_id and q.status='published'
    where esq.exam_set_id=a.exam_set_id;

    select count(*) into final_score
    from public.exam_attempt_answers ea
    join public.questions q on q.id=ea.question_id
    where ea.attempt_id=a.id and ea.selected_option=q.correct_option;

    update public.exam_attempts
    set submitted_at=now(),status=final_status,score=final_score,total_questions=total
    where id=a.id;
  else
    final_status := a.status;
    final_score := coalesce(a.score,0);
    total := a.total_questions;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'question_id',q.id,
    'question_text',q.question_text,
    'selected_option',ea.selected_option,
    'correct_option',q.correct_option,
    'is_correct',coalesce(ea.selected_option=q.correct_option,false),
    'explanation_correct',q.explanation_correct
  ) order by esq.sort_order),'[]'::jsonb)
  into answer_payload
  from public.exam_set_questions esq
  join public.questions q on q.id=esq.question_id
  left join public.exam_attempt_answers ea
    on ea.attempt_id=a.id and ea.question_id=q.id
  where esq.exam_set_id=a.exam_set_id;

  return jsonb_build_object(
    'status',final_status,
    'score',coalesce(final_score,0),
    'total',coalesce(total,0),
    'percentage',case when coalesce(total,0)>0 then round((coalesce(final_score,0)::numeric/total)*100,1) else 0 end,
    'answers',answer_payload
  );
end;
$$;

revoke all on function public.start_exam_attempt(uuid) from public;
revoke all on function public.submit_exam_answer(uuid,uuid,text) from public;
revoke all on function public.finish_exam_attempt(uuid) from public;
grant execute on function public.start_exam_attempt(uuid) to authenticated;
grant execute on function public.submit_exam_answer(uuid,uuid,text) to authenticated;
grant execute on function public.finish_exam_attempt(uuid) to authenticated;

commit;

-- <<< supabase/10_timed_exam_attempts.sql


-- >>> supabase/11_classrooms_and_assignments.sql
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

-- <<< supabase/11_classrooms_and_assignments.sql


-- >>> supabase/12_enforce_classroom_exam_access.sql
-- Mi3yar Phase 17: enforce classroom assignment membership and time windows at exam start.
-- Apply after Phase 16 classroom tables and Phase 11 timed exam RPCs.
-- Test in staging before production.

begin;

create or replace function public.start_exam_attempt(p_exam_set_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.exam_sets%rowtype;
  attempt_id uuid;
  q_count integer;
  question_payload jsonb;
  deadline timestamptz;
  assignment_count integer;
  allowed_assignment record;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select * into e
  from public.exam_sets
  where id = p_exam_set_id and is_published = true;
  if not found then raise exception 'Exam is not available'; end if;

  -- If an exam has at least one classroom assignment, ordinary learners
  -- must be members of a classroom assigned this exam and within its window.
  select count(*) into assignment_count
  from public.classroom_exam_assignments
  where exam_set_id = e.id;

  if assignment_count > 0 and not public.is_staff() then
    select ca.* into allowed_assignment
    from public.classroom_exam_assignments ca
    join public.classroom_members cm
      on cm.classroom_id = ca.classroom_id
     and cm.user_id = auth.uid()
    where ca.exam_set_id = e.id
      and (ca.starts_at is null or now() >= ca.starts_at)
      and (ca.ends_at is null or now() <= ca.ends_at)
    order by ca.starts_at nulls first
    limit 1;

    if not found then
      if exists (
        select 1
        from public.classroom_exam_assignments ca
        join public.classroom_members cm
          on cm.classroom_id = ca.classroom_id
         and cm.user_id = auth.uid()
        where ca.exam_set_id = e.id
      ) then
        raise exception 'Exam assignment is not yet open or assignment has expired';
      else
        raise exception 'You are not a member of a classroom assigned this exam';
      end if;
    end if;
  end if;

  if e.course_id is not null
     and exists (
       select 1 from public.courses c
       where c.id = e.course_id and c.access_level = 'premium'
     )
     and not public.has_active_premium()
     and not public.is_staff() then
    raise exception 'Premium subscription required';
  end if;

  select count(*) into q_count
  from public.exam_set_questions esq
  join public.questions q
    on q.id = esq.question_id and q.status = 'published'
  where esq.exam_set_id = e.id;

  if q_count = 0 then raise exception 'Exam has no published questions'; end if;
  if q_count > e.question_count then
    raise exception 'Exam contains more questions than its configured target';
  end if;

  deadline := now() + make_interval(mins => e.duration_minutes);

  insert into public.exam_attempts(exam_set_id,user_id,ends_at,total_questions)
  values(e.id,auth.uid(),deadline,q_count)
  returning id into attempt_id;

  select jsonb_agg(jsonb_build_object(
    'id',q.id,
    'question_text',q.question_text,
    'option_a',q.option_a,
    'option_b',q.option_b,
    'option_c',q.option_c,
    'option_d',q.option_d
  ) order by esq.sort_order)
  into question_payload
  from public.exam_set_questions esq
  join public.questions q
    on q.id = esq.question_id and q.status = 'published'
  where esq.exam_set_id = e.id;

  return jsonb_build_object(
    'attempt_id',attempt_id,
    'ends_at',deadline,
    'questions',coalesce(question_payload,'[]'::jsonb)
  );
end;
$$;

revoke all on function public.start_exam_attempt(uuid) from public;
grant execute on function public.start_exam_attempt(uuid) to authenticated;

commit;

-- <<< supabase/12_enforce_classroom_exam_access.sql


-- >>> supabase/13_notifications_center.sql
-- Mi3yar Phase 18: in-app notifications for classroom assignments and exam results.
-- Run after Phase 16 classroom tables and Phase 11 timed exam tables exist.
-- Test with separate teacher and learner accounts in staging first.

begin;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('exam_assigned','exam_result','system')),
  title text not null,
  body text not null,
  entity_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_user_created_idx
  on public.notifications(user_id,created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications(user_id,created_at desc)
  where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "mi3yar_notifications_select_own" on public.notifications;
create policy "mi3yar_notifications_select_own"
on public.notifications for select to authenticated
using (user_id = auth.uid());

drop policy if exists "mi3yar_notifications_update_own" on public.notifications;
create policy "mi3yar_notifications_update_own"
on public.notifications for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- No direct client insert/delete policy: only trusted database triggers create notifications.
revoke insert, delete on public.notifications from anon, authenticated;
grant select, update on public.notifications to authenticated;

create or replace function public.notify_classroom_exam_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  exam_title text;
  classroom_title text;
begin
  select title into exam_title
  from public.exam_sets where id = new.exam_set_id;

  select name into classroom_title
  from public.classrooms where id = new.classroom_id;

  insert into public.notifications(user_id,type,title,body,entity_id)
  select cm.user_id,
         'exam_assigned',
         'اختبار جديد مخصص لفصلك',
         'تم توزيع اختبار "' || coalesce(exam_title,'اختبار') ||
         '" على فصل "' || coalesce(classroom_title,'فصلك') || '".' ||
         case when new.starts_at is not null
              then ' يبدأ في ' || to_char(new.starts_at at time zone 'UTC','YYYY-MM-DD HH24:MI') || ' UTC.'
              else '' end ||
         case when new.ends_at is not null
              then ' وينتهي في ' || to_char(new.ends_at at time zone 'UTC','YYYY-MM-DD HH24:MI') || ' UTC.'
              else '' end,
         new.id
  from public.classroom_members cm
  where cm.classroom_id = new.classroom_id;

  return new;
end;
$$;

drop trigger if exists trg_notify_classroom_exam_assignment on public.classroom_exam_assignments;
create trigger trg_notify_classroom_exam_assignment
after insert on public.classroom_exam_assignments
for each row execute function public.notify_classroom_exam_assignment();

create or replace function public.notify_exam_attempt_result()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  exam_title text;
  pct numeric;
begin
  if old.submitted_at is null and new.submitted_at is not null then
    select title into exam_title
    from public.exam_sets where id = new.exam_set_id;

    pct := case when coalesce(new.total_questions,0)>0
      then round((coalesce(new.score,0)::numeric / new.total_questions)*100,1)
      else 0 end;

    insert into public.notifications(user_id,type,title,body,entity_id)
    values(
      new.user_id,
      'exam_result',
      'صدرت نتيجة اختبارك',
      'ظهرت نتيجة اختبار "' || coalesce(exam_title,'الاختبار') ||
      '": ' || coalesce(new.score,0) || '/' ||
      coalesce(new.total_questions,0) || ' (' || pct || '%).',
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_exam_attempt_result on public.exam_attempts;
create trigger trg_notify_exam_attempt_result
after update of submitted_at on public.exam_attempts
for each row execute function public.notify_exam_attempt_result();

commit;

-- <<< supabase/13_notifications_center.sql


-- >>> supabase/14_subscription_management.sql
-- Mi3yar Phase 19: subscription plans, requests, and controlled manual approval.
-- This phase does NOT charge cards or verify external transfers automatically.
-- Run after profiles, notifications, and the existing is_staff() helper are installed.

begin;

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text,
  price_sar numeric(10,2) not null check (price_sar >= 0),
  duration_days integer not null check (duration_days between 1 and 3650),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  payment_reference text,
  notes text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  request_id uuid unique references public.subscription_requests(id) on delete restrict,
  status text not null default 'active'
    check (status in ('active','expired','cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists subscription_requests_user_idx
  on public.subscription_requests(user_id,created_at desc);
create index if not exists subscription_requests_status_idx
  on public.subscription_requests(status,created_at desc);
create index if not exists user_subscriptions_user_end_idx
  on public.user_subscriptions(user_id,ends_at desc);

alter table public.subscription_plans enable row level security;
alter table public.subscription_requests enable row level security;
alter table public.user_subscriptions enable row level security;

drop policy if exists "mi3yar_plans_read_active" on public.subscription_plans;
create policy "mi3yar_plans_read_active"
on public.subscription_plans for select to authenticated
using (is_active or public.is_staff());

drop policy if exists "mi3yar_plans_staff_manage" on public.subscription_plans;
create policy "mi3yar_plans_staff_manage"
on public.subscription_plans for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_subscription_requests_read" on public.subscription_requests;
create policy "mi3yar_subscription_requests_read"
on public.subscription_requests for select to authenticated
using (user_id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_subscription_requests_insert_own" on public.subscription_requests;
create policy "mi3yar_subscription_requests_insert_own"
on public.subscription_requests for insert to authenticated
with check (
  user_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

drop policy if exists "mi3yar_subscription_requests_staff_update" on public.subscription_requests;
create policy "mi3yar_subscription_requests_staff_update"
on public.subscription_requests for update to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_user_subscriptions_read" on public.user_subscriptions;
create policy "mi3yar_user_subscriptions_read"
on public.user_subscriptions for select to authenticated
using (user_id = auth.uid() or public.is_staff());

revoke insert, update, delete on public.user_subscriptions from anon, authenticated;
grant select on public.user_subscriptions to authenticated;
grant select, insert on public.subscription_requests to authenticated;
grant update on public.subscription_requests to authenticated;
grant select on public.subscription_plans to authenticated;
grant insert, update on public.subscription_plans to authenticated;

-- Central entitlement check used by premium-course access and timed exam start.
create or replace function public.has_active_premium()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_subscriptions us
    where us.user_id = auth.uid()
      and us.status = 'active'
      and us.starts_at <= now()
      and us.ends_at > now()
  );
$$;

revoke all on function public.has_active_premium() from public;
grant execute on function public.has_active_premium() to authenticated;

create or replace function public.review_subscription_request(
  p_request_id uuid,
  p_status text,
  p_review_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.subscription_requests%rowtype;
  p public.subscription_plans%rowtype;
  new_subscription_id uuid;
  start_time timestamptz := now();
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Staff permission required';
  end if;
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid review status';
  end if;

  select * into r
  from public.subscription_requests
  where id = p_request_id
  for update;
  if not found then raise exception 'Subscription request not found'; end if;
  if r.status <> 'pending' then raise exception 'Request has already been reviewed'; end if;

  select * into p from public.subscription_plans where id = r.plan_id;
  if not found then raise exception 'Subscription plan not found'; end if;

  update public.subscription_requests
  set status = p_status,
      reviewed_by = auth.uid(),
      reviewed_at = start_time,
      review_notes = nullif(trim(coalesce(p_review_notes,'')),'')
  where id = r.id;

  if p_status = 'approved' then
    if not p.is_active then raise exception 'This plan is inactive'; end if;

    update public.user_subscriptions
    set status = 'expired'
    where user_id = r.user_id and status = 'active' and ends_at > start_time;

    insert into public.user_subscriptions(
      user_id,plan_id,request_id,status,starts_at,ends_at
    )
    values(
      r.user_id,p.id,r.id,'active',start_time,
      start_time + make_interval(days => p.duration_days)
    )
    returning id into new_subscription_id;

    insert into public.notifications(user_id,type,title,body,entity_id)
    values(
      r.user_id,'system','تم تفعيل اشتراكك في مِعيار',
      'تم اعتماد طلبك وتفعيل باقة ' || p.name || '.',
      new_subscription_id
    );
  else
    insert into public.notifications(user_id,type,title,body,entity_id)
    values(
      r.user_id,'system','تحديث طلب الاشتراك',
      'تم رفض طلب الاشتراك. يمكنك مراجعة الملاحظات أو التواصل مع الإدارة.',
      r.id
    );
  end if;

  return jsonb_build_object(
    'request_id',r.id,
    'status',p_status,
    'subscription_id',new_subscription_id
  );
end;
$$;

revoke all on function public.review_subscription_request(uuid,text,text) from public;
grant execute on function public.review_subscription_request(uuid,text,text) to authenticated;

commit;

-- <<< supabase/14_subscription_management.sql


-- >>> supabase/14z_subscription_schema_alignment.sql
-- Mi3yar Phase 14z: align subscription schema created by phases 6 and 19.
-- Run after 07_courses_access_plans.sql and 14_subscription_management.sql,
-- and before 15_payment_transaction_ledger.sql and 16_payment_confirmation_and_activation.sql.
-- Additive and idempotent. Take a fresh backup before applying in production.

begin;

do $$
begin
  if to_regclass('public.subscription_plans') is null
     or to_regclass('public.user_subscriptions') is null
     or to_regclass('public.subscription_requests') is null then
    raise exception 'Required subscription tables are missing. Apply phases 07 and 14 first.';
  end if;
end;
$$;

-- Phase 07 created these tables before the richer Phase 19 definition.
-- CREATE TABLE IF NOT EXISTS in phase 14 cannot add the missing columns.
alter table public.subscription_plans
  add column if not exists price_sar numeric(10,2) not null default 0,
  add column if not exists updated_at timestamptz not null default now();

-- Phase 07's free seed used NULL duration; the unified plan model needs a
-- concrete duration for payment activation and admin display.
update public.subscription_plans
set duration_days = 3650
where duration_days is null;

alter table public.subscription_plans
  alter column duration_days set default 30,
  alter column duration_days set not null;

-- The admin UI creates plans without supplying a code.
alter table public.subscription_plans
  alter column code set default ('plan-' || replace(gen_random_uuid()::text, '-', ''));

-- Phase 07's user_subscriptions table predates request-linked approvals/payments.
alter table public.user_subscriptions
  add column if not exists request_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.user_subscriptions'::regclass
      and conname = 'user_subscriptions_request_id_fkey'
  ) then
    alter table public.user_subscriptions
      add constraint user_subscriptions_request_id_fkey
      foreign key (request_id)
      references public.subscription_requests(id)
      on delete restrict;
  end if;
end;
$$;

create unique index if not exists user_subscriptions_request_id_uidx
  on public.user_subscriptions(request_id)
  where request_id is not null;

create index if not exists subscription_plans_active_price_idx
  on public.subscription_plans(is_active, price_sar);

-- Existing RLS policies continue to control which authenticated users can write.
grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;
grant select on public.subscription_requests to authenticated;
grant insert, update on public.subscription_requests to authenticated;
grant select on public.user_subscriptions to authenticated;

commit;

-- <<< supabase/14z_subscription_schema_alignment.sql


-- >>> supabase/15_payment_transaction_ledger.sql
-- Mi3yar Phase 20: payment transaction ledger.
-- Payment rows are written only by trusted server-side integration (Edge Function/webhook).
-- Do not grant clients permission to mark payments as paid.

begin;

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  subscription_request_id uuid references public.subscription_requests(id) on delete restrict,
  amount_sar numeric(10,2) not null check (amount_sar >= 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  status text not null default 'pending'
    check (status in ('pending','paid','failed','cancelled','refunded')),
  provider text not null,
  provider_reference text unique,
  checkout_url text,
  idempotency_key text not null unique,
  failure_reason text,
  raw_event_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists payment_transactions_user_created_idx
  on public.payment_transactions(user_id,created_at desc);
create index if not exists payment_transactions_status_idx
  on public.payment_transactions(status,created_at desc);

alter table public.payment_transactions enable row level security;

drop policy if exists "mi3yar_payment_read_own_or_staff" on public.payment_transactions;
create policy "mi3yar_payment_read_own_or_staff"
on public.payment_transactions for select to authenticated
using (user_id = auth.uid() or public.is_staff());

revoke insert, update, delete on public.payment_transactions from anon, authenticated;
grant select on public.payment_transactions to authenticated;

commit;

-- <<< supabase/15_payment_transaction_ledger.sql


-- >>> supabase/16_payment_confirmation_and_activation.sql
-- Mi3yar Phase 21: server-side payment event ledger and atomic subscription activation.
-- Only a trusted, signature-verified provider webhook may call the service-role RPC.
-- Provider-specific signature verification is intentionally not guessed here.

begin;

create table if not exists public.payment_provider_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  payment_transaction_id uuid references public.payment_transactions(id) on delete restrict,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_status text not null default 'received'
    check (processing_status in ('received','processed','ignored','failed')),
  processing_note text,
  unique(provider,provider_event_id)
);

create index if not exists payment_provider_events_status_idx
  on public.payment_provider_events(processing_status,received_at);

alter table public.payment_provider_events enable row level security;
-- No client-facing policies: provider event payloads and processing state are server-only.
revoke all on public.payment_provider_events from anon, authenticated;

create or replace function public.confirm_subscription_payment(
  p_transaction_id uuid,
  p_provider text,
  p_provider_reference text,
  p_provider_event_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  tx public.payment_transactions%rowtype;
  req public.subscription_requests%rowtype;
  plan public.subscription_plans%rowtype;
  new_sub_id uuid;
  event_row_id uuid;
  now_at timestamptz := now();
begin
  -- This RPC must only be invoked with the Supabase service role after
  -- cryptographic provider webhook verification in a trusted Edge Function.
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  if nullif(trim(coalesce(p_provider,'')),'') is null
     or nullif(trim(coalesce(p_provider_reference,'')),'') is null
     or nullif(trim(coalesce(p_provider_event_id,'')),'') is null then
    raise exception 'Provider identifiers are required';
  end if;

  insert into public.payment_provider_events(
    provider,provider_event_id,event_type,processing_status
  ) values(p_provider,p_provider_event_id,'payment.succeeded','received')
  on conflict(provider,provider_event_id) do nothing
  returning id into event_row_id;

  if event_row_id is null then
    return jsonb_build_object('status','duplicate_event');
  end if;

  select * into tx
  from public.payment_transactions
  where id = p_transaction_id
  for update;
  if not found then raise exception 'Payment transaction not found'; end if;

  if tx.provider <> p_provider then
    raise exception 'Payment provider mismatch';
  end if;

  if tx.status = 'paid' then
    update public.payment_provider_events
    set processing_status='ignored',processed_at=now_at,
        processing_note='Transaction already paid'
    where id=event_row_id;
    return jsonb_build_object('status','already_paid');
  end if;

  if tx.status <> 'pending' then
    raise exception 'Payment transaction is not pending';
  end if;

  if tx.subscription_request_id is null then
    raise exception 'Payment is not linked to a subscription request';
  end if;

  select * into req
  from public.subscription_requests
  where id=tx.subscription_request_id
  for update;
  if not found then raise exception 'Subscription request not found'; end if;
  if req.status <> 'pending' then raise exception 'Subscription request is not pending'; end if;

  select * into plan
  from public.subscription_plans
  where id=req.plan_id
  for update;
  if not found then raise exception 'Subscription plan not found'; end if;
  if not plan.is_active then raise exception 'Subscription plan is inactive'; end if;
  if tx.currency <> 'SAR' or tx.amount_sar <> plan.price_sar then
    raise exception 'Payment amount or currency mismatch';
  end if;

  update public.payment_transactions
  set status='paid',
      provider_reference=p_provider_reference,
      paid_at=now_at,
      updated_at=now_at,
      failure_reason=null
  where id=tx.id;

  update public.subscription_requests
  set status='approved',
      reviewed_at=now_at,
      review_notes='Automatically approved after verified provider payment'
  where id=req.id;

  update public.user_subscriptions
  set status='expired'
  where user_id=req.user_id and status='active' and ends_at>now_at;

  insert into public.user_subscriptions(
    user_id,plan_id,request_id,status,starts_at,ends_at
  ) values(
    req.user_id,plan.id,req.id,'active',now_at,
    now_at + make_interval(days=>plan.duration_days)
  )
  returning id into new_sub_id;

  insert into public.notifications(user_id,type,title,body,entity_id)
  values(
    req.user_id,'system','تم الدفع وتفعيل اشتراكك',
    'تم تأكيد الدفع بنجاح وتفعيل باقة '||plan.name||'.',
    new_sub_id
  );

  update public.payment_provider_events
  set payment_transaction_id=tx.id,
      processing_status='processed',
      processed_at=now_at,
      processing_note='Payment verified and subscription activated'
  where id=event_row_id;

  return jsonb_build_object(
    'status','paid',
    'transaction_id',tx.id,
    'subscription_id',new_sub_id
  );
end;
$$;

revoke all on function public.confirm_subscription_payment(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.confirm_subscription_payment(uuid,text,text,text) to service_role;

commit;

-- <<< supabase/16_payment_confirmation_and_activation.sql


-- >>> supabase/17_refund_workflow.sql
-- Mi3yar Phase 22: refund request workflow and verified refund confirmation.
-- Approval is administrative only. Marking a payment refunded requires a trusted
-- provider webhook / service-role call after the provider confirms the refund.

begin;

create table if not exists public.refund_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_transaction_id uuid not null references public.payment_transactions(id) on delete restrict,
  reason text not null check (char_length(trim(reason)) between 5 and 1000),
  status text not null default 'requested'
    check (status in ('requested','approved','rejected','processed')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  processed_at timestamptz,
  provider_refund_reference text,
  unique(payment_transaction_id)
);

create index if not exists refund_requests_user_created_idx
  on public.refund_requests(user_id,created_at desc);
create index if not exists refund_requests_status_idx
  on public.refund_requests(status,created_at desc);

alter table public.refund_requests enable row level security;

drop policy if exists "mi3yar_refunds_read_own_or_staff" on public.refund_requests;
create policy "mi3yar_refunds_read_own_or_staff"
on public.refund_requests for select to authenticated
using (user_id=auth.uid() or public.is_staff());

drop policy if exists "mi3yar_refunds_insert_own" on public.refund_requests;
create policy "mi3yar_refunds_insert_own"
on public.refund_requests for insert to authenticated
with check (
  user_id=auth.uid()
  and status='requested'
  and reviewed_by is null
  and reviewed_at is null
  and processed_at is null
  and exists (
    select 1 from public.payment_transactions pt
    where pt.id=payment_transaction_id
      and pt.user_id=auth.uid()
      and pt.status='paid'
  )
);

revoke update, delete on public.refund_requests from anon, authenticated;
grant select, insert on public.refund_requests to authenticated;

create or replace function public.review_refund_request(
  p_request_id uuid,
  p_status text,
  p_review_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rr public.refund_requests%rowtype;
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Staff permission required';
  end if;
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid review status';
  end if;

  select * into rr
  from public.refund_requests
  where id=p_request_id
  for update;
  if not found then raise exception 'Refund request not found'; end if;
  if rr.status <> 'requested' then raise exception 'Refund request already reviewed'; end if;

  update public.refund_requests
  set status=p_status,
      reviewed_by=auth.uid(),
      reviewed_at=now(),
      review_notes=nullif(trim(coalesce(p_review_notes,'')),'')
  where id=rr.id;

  insert into public.notifications(user_id,type,title,body,entity_id)
  values(
    rr.user_id,'system',
    case when p_status='approved' then 'تمت الموافقة على طلب الاسترداد' else 'تم رفض طلب الاسترداد' end,
    case when p_status='approved'
      then 'تمت الموافقة الإدارية على الطلب. سيتم إشعارك بعد تأكيد تنفيذ الاسترداد من مزود الدفع.'
      else 'تم رفض طلب الاسترداد. راجع ملاحظات الإدارة في حسابك.' end,
    rr.id
  );

  return jsonb_build_object('request_id',rr.id,'status',p_status);
end;
$$;

revoke all on function public.review_refund_request(uuid,text,text) from public,anon;
grant execute on function public.review_refund_request(uuid,text,text) to authenticated;

create or replace function public.confirm_refund_processed(
  p_request_id uuid,
  p_provider_refund_reference text,
  p_provider_event_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rr public.refund_requests%rowtype;
  tx public.payment_transactions%rowtype;
  event_id uuid;
  now_at timestamptz:=now();
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if nullif(trim(coalesce(p_provider_refund_reference,'')),'') is null
     or nullif(trim(coalesce(p_provider_event_id,'')),'') is null then
    raise exception 'Provider refund identifiers are required';
  end if;

  insert into public.payment_provider_events(
    provider,provider_event_id,event_type,processing_status
  )
  select pt.provider,p_provider_event_id,'refund.succeeded','received'
  from public.refund_requests r
  join public.payment_transactions pt on pt.id=r.payment_transaction_id
  where r.id=p_request_id
  on conflict(provider,provider_event_id) do nothing
  returning id into event_id;

  if event_id is null then
    return jsonb_build_object('status','duplicate_event');
  end if;

  select * into rr from public.refund_requests where id=p_request_id for update;
  if not found then raise exception 'Refund request not found'; end if;
  if rr.status='processed' then
    update public.payment_provider_events
    set processing_status='ignored',processed_at=now_at,processing_note='Refund already processed'
    where id=event_id;
    return jsonb_build_object('status','already_processed');
  end if;
  if rr.status<>'approved' then raise exception 'Refund request is not approved'; end if;

  select * into tx from public.payment_transactions
  where id=rr.payment_transaction_id for update;
  if not found then raise exception 'Payment transaction not found'; end if;
  if tx.status<>'paid' then raise exception 'Payment is not in paid state'; end if;

  update public.payment_transactions
  set status='refunded',
      updated_at=now_at,
      failure_reason=null
  where id=tx.id;

  update public.refund_requests
  set status='processed',
      processed_at=now_at,
      provider_refund_reference=p_provider_refund_reference
  where id=rr.id;

  update public.payment_provider_events
  set payment_transaction_id=tx.id,
      processing_status='processed',
      processed_at=now_at,
      processing_note='Refund confirmed by provider adapter'
  where id=event_id;

  insert into public.notifications(user_id,type,title,body,entity_id)
  values(rr.user_id,'system','تم تنفيذ استرداد المبلغ',
         'أكد مزود الدفع تنفيذ عملية الاسترداد. قد يختلف وقت ظهور المبلغ بحسب جهة إصدار وسيلة الدفع.',
         rr.id);

  return jsonb_build_object('status','refunded','refund_request_id',rr.id);
end;
$$;

revoke all on function public.confirm_refund_processed(uuid,text,text) from public,anon,authenticated;
grant execute on function public.confirm_refund_processed(uuid,text,text) to service_role;

commit;

-- <<< supabase/17_refund_workflow.sql


-- >>> supabase/18_invoice_register.sql
-- Mi3yar Phase 23: invoice snapshots and printable receipt data.
-- Draft/operational invoice register only; not a certified ZATCA e-invoicing integration.

begin;

create sequence if not exists public.mi3yar_invoice_number_seq start 1;

create table if not exists public.invoice_settings (
  id uuid primary key default gen_random_uuid(),
  seller_legal_name text not null default 'يرجى استكمال الاسم القانوني',
  seller_tax_number text,
  seller_address text,
  seller_email text,
  vat_rate numeric(5,2) not null default 0 check (vat_rate between 0 and 100),
  currency text not null default 'SAR' check (currency='SAR'),
  updated_at timestamptz not null default now()
);

insert into public.invoice_settings(id)
select gen_random_uuid()
where not exists(select 1 from public.invoice_settings);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  payment_transaction_id uuid not null unique references public.payment_transactions(id) on delete restrict,
  subscription_request_id uuid references public.subscription_requests(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  buyer_email text,
  seller_legal_name text not null,
  seller_tax_number text,
  seller_address text,
  seller_email text,
  description text not null default 'اشتراك مِعيار',
  subtotal_sar numeric(10,2) not null check (subtotal_sar>=0),
  vat_rate numeric(5,2) not null default 0 check (vat_rate between 0 and 100),
  vat_amount_sar numeric(10,2) not null default 0 check (vat_amount_sar>=0),
  total_sar numeric(10,2) not null check (total_sar>=0),
  currency text not null default 'SAR' check(currency='SAR'),
  status text not null default 'issued' check(status in ('issued','void')),
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists invoices_user_issued_idx
  on public.invoices(user_id,issued_at desc);

alter table public.invoice_settings enable row level security;
alter table public.invoices enable row level security;

drop policy if exists "mi3yar_invoice_settings_staff_read" on public.invoice_settings;
create policy "mi3yar_invoice_settings_staff_read"
on public.invoice_settings for select to authenticated
using(public.is_staff());

drop policy if exists "mi3yar_invoice_settings_staff_update" on public.invoice_settings;
create policy "mi3yar_invoice_settings_staff_update"
on public.invoice_settings for update to authenticated
using(public.is_staff())
with check(public.is_staff());

drop policy if exists "mi3yar_invoices_read_own_or_staff" on public.invoices;
create policy "mi3yar_invoices_read_own_or_staff"
on public.invoices for select to authenticated
using(user_id=auth.uid() or public.is_staff());

revoke insert,update,delete on public.invoices from anon,authenticated;
grant select on public.invoices to authenticated;
grant select,update on public.invoice_settings to authenticated;

create or replace function public.issue_invoice_for_paid_transaction()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  req public.subscription_requests%rowtype;
  plan public.subscription_plans%rowtype;
  cfg public.invoice_settings%rowtype;
  buyer_mail text;
  rate numeric(5,2);
  subtotal numeric(10,2);
  tax numeric(10,2);
  inv_no text;
begin
  if old.status is distinct from 'paid' and new.status='paid' then
    if new.subscription_request_id is null then
      raise exception 'Cannot issue subscription invoice without request reference';
    end if;

    select * into req from public.subscription_requests
    where id=new.subscription_request_id;
    if not found then raise exception 'Subscription request not found'; end if;

    select * into plan from public.subscription_plans where id=req.plan_id;
    if not found then raise exception 'Subscription plan not found'; end if;

    select * into cfg from public.invoice_settings limit 1;
    if not found then raise exception 'Invoice settings are not configured'; end if;

    select email into buyer_mail from auth.users where id=new.user_id;

    -- Plan price is treated as VAT-inclusive to preserve the exact charged total.
    rate:=cfg.vat_rate;
    subtotal:=round(new.amount_sar/(1+(rate/100)),2);
    tax:=round(new.amount_sar-subtotal,2);
    inv_no:='MYR-'||to_char(now() at time zone 'UTC','YYYYMM')||'-'||lpad(nextval('public.mi3yar_invoice_number_seq')::text,7,'0');

    insert into public.invoices(
      invoice_number,payment_transaction_id,subscription_request_id,user_id,buyer_email,
      seller_legal_name,seller_tax_number,seller_address,seller_email,
      description,subtotal_sar,vat_rate,vat_amount_sar,total_sar,currency
    ) values(
      inv_no,new.id,req.id,new.user_id,buyer_mail,
      cfg.seller_legal_name,cfg.seller_tax_number,cfg.seller_address,cfg.seller_email,
      'اشتراك مِعيار - '||plan.name,subtotal,rate,tax,new.amount_sar,new.currency
    )
    on conflict(payment_transaction_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_issue_invoice_for_paid_transaction on public.payment_transactions;
create trigger trg_issue_invoice_for_paid_transaction
after update of status on public.payment_transactions
for each row execute function public.issue_invoice_for_paid_transaction();

commit;

-- <<< supabase/18_invoice_register.sql


-- >>> supabase/19_certificates.sql
-- Mi3yar Phase 31: exam completion certificates and public verification.
-- Certificates are issued only from submitted exam attempts and are not academic degrees.

begin;

create sequence if not exists public.mi3yar_certificate_number_seq start 1;

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  exam_attempt_id uuid not null unique references public.exam_attempts(id) on delete restrict,
  exam_set_id uuid not null references public.exam_sets(id) on delete restrict,
  score integer not null check(score>=0),
  total_questions integer not null check(total_questions>0),
  score_percent numeric(5,2) not null check(score_percent between 0 and 100),
  issued_at timestamptz not null default now(),
  status text not null default 'issued' check(status in ('issued','revoked')),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text
);

create index if not exists certificates_user_issued_idx
  on public.certificates(user_id,issued_at desc);
create index if not exists certificates_exam_set_idx
  on public.certificates(exam_set_id);

alter table public.certificates enable row level security;

drop policy if exists "mi3yar_certificates_read_own_or_staff" on public.certificates;
create policy "mi3yar_certificates_read_own_or_staff"
on public.certificates for select to authenticated
using(user_id=auth.uid() or public.is_staff());

revoke insert,update,delete on public.certificates from anon,authenticated;
grant select on public.certificates to authenticated;

create or replace function public.issue_exam_certificate(
  p_attempt_id uuid,
  p_min_score_percent numeric default 80
)
returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
  att public.exam_attempts%rowtype;
  cert public.certificates%rowtype;
  pct numeric(5,2);
  cert_code text;
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Staff permission required';
  end if;
  if p_min_score_percent is null or p_min_score_percent<1 or p_min_score_percent>100 then
    raise exception 'Invalid passing threshold';
  end if;

  select * into att
  from public.exam_attempts
  where id=p_attempt_id
  for update;
  if not found then raise exception 'Exam attempt not found'; end if;
  if att.submitted_at is null or att.total_questions is null or att.total_questions<=0 then
    raise exception 'Exam attempt is not completed';
  end if;
  pct:=round((att.score::numeric/att.total_questions::numeric)*100,2);
  if pct<p_min_score_percent then
    raise exception 'Learner did not meet the passing threshold';
  end if;

  select * into cert from public.certificates where exam_attempt_id=att.id;
  if found then
    if cert.status='revoked' then raise exception 'Certificate for this attempt was revoked'; end if;
    return jsonb_build_object('certificate_id',cert.id,'certificate_code',cert.certificate_code,'status',cert.status,'existing',true);
  end if;

  cert_code:='MYR-'||to_char(now() at time zone 'UTC','YYYY')||'-'||lpad(nextval('public.mi3yar_certificate_number_seq')::text,7,'0');
  insert into public.certificates(
    certificate_code,user_id,exam_attempt_id,exam_set_id,score,total_questions,score_percent
  ) values(
    cert_code,att.user_id,att.id,att.exam_set_id,att.score,att.total_questions,pct
  ) returning * into cert;

  insert into public.notifications(user_id,type,title,body,entity_id)
  values(att.user_id,'system','صدرت لك شهادة اجتياز',
    'تم إصدار شهادة اجتياز لاختبار مِعيار. رقم الشهادة: '||cert.certificate_code,
    cert.id);

  return jsonb_build_object('certificate_id',cert.id,'certificate_code',cert.certificate_code,'status',cert.status,'existing',false);
end;
$$;

create or replace function public.revoke_exam_certificate(
  p_certificate_id uuid,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
  cert public.certificates%rowtype;
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Staff permission required';
  end if;
  select * into cert from public.certificates where id=p_certificate_id for update;
  if not found then raise exception 'Certificate not found'; end if;
  if cert.status='revoked' then
    return jsonb_build_object('certificate_id',cert.id,'status','revoked','already_revoked',true);
  end if;

  update public.certificates
  set status='revoked',revoked_at=now(),revoked_by=auth.uid(),
      revocation_reason=nullif(trim(coalesce(p_reason,'')),'')
  where id=cert.id;

  insert into public.notifications(user_id,type,title,body,entity_id)
  values(cert.user_id,'system','تم إلغاء الشهادة',
    'تم إلغاء الشهادة رقم '||cert.certificate_code||'. يرجى التواصل مع إدارة المنصة عند الحاجة.',
    cert.id);

  return jsonb_build_object('certificate_id',cert.id,'status','revoked');
end;
$$;

create or replace function public.verify_exam_certificate(p_certificate_code text)
returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
  cert public.certificates%rowtype;
  learner text;
  exam text;
begin
  if nullif(trim(coalesce(p_certificate_code,'')),'') is null then
    raise exception 'Certificate code is required';
  end if;

  select * into cert
  from public.certificates
  where upper(certificate_code)=upper(trim(p_certificate_code));

  if not found then
    return jsonb_build_object('valid',false,'status','not_found');
  end if;

  select p.display_name into learner
  from public.profiles p where p.id=cert.user_id;
  select e.title into exam
  from public.exam_sets e where e.id=cert.exam_set_id;

  return jsonb_build_object(
    'valid',cert.status='issued',
    'status',cert.status,
    'certificate_code',cert.certificate_code,
    'learner_name',coalesce(learner,'المتعلم'),
    'exam_title',coalesce(exam,'اختبار مِعيار'),
    'score_percent',cert.score_percent,
    'issued_at',cert.issued_at
  );
end;
$$;

revoke all on function public.issue_exam_certificate(uuid,numeric) from public,anon;
grant execute on function public.issue_exam_certificate(uuid,numeric) to authenticated;
revoke all on function public.revoke_exam_certificate(uuid,text) from public,anon;
grant execute on function public.revoke_exam_certificate(uuid,text) to authenticated;
revoke all on function public.verify_exam_certificate(text) from public;
grant execute on function public.verify_exam_certificate(text) to anon,authenticated;

commit;

-- <<< supabase/19_certificates.sql


-- >>> supabase/21_secure_practice_quiz.sql
-- MI3YAR PHASE 33 - SECURE PRACTICE QUIZ
-- Additive migration. Apply only after a fresh database backup and review.
-- Learner clients receive question text/options only. The answer key and
-- feedback are returned only after the server records the submitted answer.

begin;

create or replace function public.start_practice_quiz(
  p_criterion_id uuid default null,
  p_limit integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_questions jsonb;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  with eligible as (
    select
      q.id,
      q.question_text,
      q.option_a,
      q.option_b,
      q.option_c,
      q.option_d,
      q.difficulty,
      q.source_page,
      exists (
        select 1
        from public.attempts a
        where a.user_id = v_user_id
          and a.question_id = q.id
          and a.is_correct = false
      ) as previously_missed
    from public.questions q
    where q.status = 'published'
      and (p_criterion_id is null or q.criterion_id = p_criterion_id)
  ),
  picked as (
    select *
    from eligible
    order by previously_missed desc, random()
    limit greatest(1, least(coalesce(p_limit, 10), 20))
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'question_text', question_text,
        'option_a', option_a,
        'option_b', option_b,
        'option_c', option_c,
        'option_d', option_d,
        'difficulty', difficulty,
        'source_page', source_page
      )
    ),
    '[]'::jsonb
  )
  into v_questions
  from picked;

  return jsonb_build_object('questions', v_questions);
end;
$$;

create or replace function public.submit_practice_answer(
  p_question_id uuid,
  p_selected_option text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_question public.questions%rowtype;
  v_is_correct boolean;
  v_feedback text;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  if upper(coalesce(p_selected_option, '')) not in ('A','B','C','D') then
    raise exception 'selected option must be A, B, C, or D'
      using errcode = '22023';
  end if;

  select *
    into v_question
  from public.questions
  where id = p_question_id
    and status = 'published';

  if not found then
    raise exception 'published question not found' using errcode = 'P0002';
  end if;

  v_is_correct := upper(p_selected_option) = upper(v_question.correct_option);

  v_feedback := case upper(p_selected_option)
    when 'A' then v_question.feedback_a
    when 'B' then v_question.feedback_b
    when 'C' then v_question.feedback_c
    when 'D' then v_question.feedback_d
  end;

  insert into public.attempts (
    user_id, question_id, selected_option, is_correct
  ) values (
    v_user_id, v_question.id, upper(p_selected_option), v_is_correct
  );

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option', upper(v_question.correct_option),
    'explanation_correct', v_question.explanation_correct,
    'selected_feedback', v_feedback
  );
end;
$$;

revoke all on function public.start_practice_quiz(uuid, integer) from public, anon;
revoke all on function public.submit_practice_answer(uuid, text) from public, anon;
grant execute on function public.start_practice_quiz(uuid, integer) to authenticated;
grant execute on function public.submit_practice_answer(uuid, text) to authenticated;

commit;

-- <<< supabase/21_secure_practice_quiz.sql


-- Final structural verification: fail and roll back if any required app table is absent.
DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(t, ', ' ORDER BY t) INTO missing
  FROM unnest(ARRAY[
    'question_drafts','specialties','courses','course_units','subscription_plans',
    'subscription_requests','user_subscriptions','exam_sets','exam_set_questions',
    'exam_attempts','exam_attempt_answers','classrooms','classroom_members',
    'classroom_exam_assignments','notifications','payment_transactions',
    'payment_provider_events','refund_requests','invoice_settings','invoices','certificates'
  ]) AS t
  WHERE to_regclass('public.' || t) IS NULL;
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Schema restore incomplete; missing tables: %', missing;
  END IF;
END $$;

COMMIT;
