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
