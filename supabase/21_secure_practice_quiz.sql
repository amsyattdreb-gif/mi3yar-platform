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
