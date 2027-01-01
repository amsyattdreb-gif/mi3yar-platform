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
