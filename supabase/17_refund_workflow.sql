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
