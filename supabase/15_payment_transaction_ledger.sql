-- Mi3yar Phase 20: payment transaction ledger.
-- Payment rows are written only by trusted server-side integration (Edge Function/webhook).
-- Do not grant clients permission to mark payments as paid.

begin;

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  subscription_request_id uuid references public.subscription_requests(id) on delete restrict,
  amount_sar numeric(10,2) not null check (amount_sar >= 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  status text not null default 'pending'
    check (status in ('pending','paid','failed','cancelled','refunded')),
  provider text not null,
  provider_reference text unique,
  checkout_url text,
  idempotency_key text not null unique,
  failure_reason text,
  raw_event_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists payment_transactions_user_created_idx
  on public.payment_transactions(user_id,created_at desc);
create index if not exists payment_transactions_status_idx
  on public.payment_transactions(status,created_at desc);

alter table public.payment_transactions enable row level security;

drop policy if exists "mi3yar_payment_read_own_or_staff" on public.payment_transactions;
create policy "mi3yar_payment_read_own_or_staff"
on public.payment_transactions for select to authenticated
using (user_id = auth.uid() or public.is_staff());

revoke insert, update, delete on public.payment_transactions from anon, authenticated;
grant select on public.payment_transactions to authenticated;

commit;
