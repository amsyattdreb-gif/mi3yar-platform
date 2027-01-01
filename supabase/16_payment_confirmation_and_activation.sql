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
