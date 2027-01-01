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
