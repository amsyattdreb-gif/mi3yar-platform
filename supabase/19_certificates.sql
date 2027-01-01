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
