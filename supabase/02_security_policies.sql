-- Run this AFTER confirming the seven public tables exist.
-- Uses the existing public.profiles role column and auth.uid().

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('owner','admin','editor')
  );
$$;

alter table public.profiles enable row level security;
alter table public.criteria enable row level security;
alter table public.subcriteria enable row level security;
alter table public.sources enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists "mi3yar_profiles_select" on public.profiles;
create policy "mi3yar_profiles_select" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_profiles_update_name" on public.profiles;
create policy "mi3yar_profiles_update_name" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "mi3yar_criteria_read" on public.criteria;
create policy "mi3yar_criteria_read" on public.criteria
for select to anon, authenticated using (is_active or public.is_staff());

drop policy if exists "mi3yar_criteria_manage" on public.criteria;
create policy "mi3yar_criteria_manage" on public.criteria
for all to authenticated using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_subcriteria_read" on public.subcriteria;
create policy "mi3yar_subcriteria_read" on public.subcriteria
for select to anon, authenticated using (true);

drop policy if exists "mi3yar_subcriteria_manage" on public.subcriteria;
create policy "mi3yar_subcriteria_manage" on public.subcriteria
for all to authenticated using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_sources_manage" on public.sources;
create policy "mi3yar_sources_manage" on public.sources
for all to authenticated using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_questions_read" on public.questions;
create policy "mi3yar_questions_read" on public.questions
for select to anon, authenticated
using (status = 'published' or public.is_staff());

drop policy if exists "mi3yar_questions_manage" on public.questions;
create policy "mi3yar_questions_manage" on public.questions
for all to authenticated using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_attempts_read" on public.attempts;
create policy "mi3yar_attempts_read" on public.attempts
for select to authenticated
using (user_id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_attempts_insert" on public.attempts;
create policy "mi3yar_attempts_insert" on public.attempts
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "mi3yar_audit_read" on public.audit_log;
create policy "mi3yar_audit_read" on public.audit_log
for select to authenticated using (public.is_staff());

drop policy if exists "mi3yar_audit_insert" on public.audit_log;
create policy "mi3yar_audit_insert" on public.audit_log
for insert to authenticated with check (public.is_staff());

-- Allow authenticated users to read only the profile fields used by the app.
-- Row access remains restricted by mi3yar_profiles_select above.
grant select (id, display_name, role) on public.profiles to authenticated;

-- Restrict direct profile role changes from client sessions.
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;
