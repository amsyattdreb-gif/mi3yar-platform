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
