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
