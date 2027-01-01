-- Mi3yar Phase 23: invoice snapshots and printable receipt data.
-- Draft/operational invoice register only; not a certified ZATCA e-invoicing integration.

begin;

create sequence if not exists public.mi3yar_invoice_number_seq start 1;

create table if not exists public.invoice_settings (
  id uuid primary key default gen_random_uuid(),
  seller_legal_name text not null default 'يرجى استكمال الاسم القانوني',
  seller_tax_number text,
  seller_address text,
  seller_email text,
  vat_rate numeric(5,2) not null default 0 check (vat_rate between 0 and 100),
  currency text not null default 'SAR' check (currency='SAR'),
  updated_at timestamptz not null default now()
);

insert into public.invoice_settings(id)
select gen_random_uuid()
where not exists(select 1 from public.invoice_settings);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  payment_transaction_id uuid not null unique references public.payment_transactions(id) on delete restrict,
  subscription_request_id uuid references public.subscription_requests(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  buyer_email text,
  seller_legal_name text not null,
  seller_tax_number text,
  seller_address text,
  seller_email text,
  description text not null default 'اشتراك مِعيار',
  subtotal_sar numeric(10,2) not null check (subtotal_sar>=0),
  vat_rate numeric(5,2) not null default 0 check (vat_rate between 0 and 100),
  vat_amount_sar numeric(10,2) not null default 0 check (vat_amount_sar>=0),
  total_sar numeric(10,2) not null check (total_sar>=0),
  currency text not null default 'SAR' check(currency='SAR'),
  status text not null default 'issued' check(status in ('issued','void')),
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists invoices_user_issued_idx
  on public.invoices(user_id,issued_at desc);

alter table public.invoice_settings enable row level security;
alter table public.invoices enable row level security;

drop policy if exists "mi3yar_invoice_settings_staff_read" on public.invoice_settings;
create policy "mi3yar_invoice_settings_staff_read"
on public.invoice_settings for select to authenticated
using(public.is_staff());

drop policy if exists "mi3yar_invoice_settings_staff_update" on public.invoice_settings;
create policy "mi3yar_invoice_settings_staff_update"
on public.invoice_settings for update to authenticated
using(public.is_staff())
with check(public.is_staff());

drop policy if exists "mi3yar_invoices_read_own_or_staff" on public.invoices;
create policy "mi3yar_invoices_read_own_or_staff"
on public.invoices for select to authenticated
using(user_id=auth.uid() or public.is_staff());

revoke insert,update,delete on public.invoices from anon,authenticated;
grant select on public.invoices to authenticated;
grant select,update on public.invoice_settings to authenticated;

create or replace function public.issue_invoice_for_paid_transaction()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  req public.subscription_requests%rowtype;
  plan public.subscription_plans%rowtype;
  cfg public.invoice_settings%rowtype;
  buyer_mail text;
  rate numeric(5,2);
  subtotal numeric(10,2);
  tax numeric(10,2);
  inv_no text;
begin
  if old.status is distinct from 'paid' and new.status='paid' then
    if new.subscription_request_id is null then
      raise exception 'Cannot issue subscription invoice without request reference';
    end if;

    select * into req from public.subscription_requests
    where id=new.subscription_request_id;
    if not found then raise exception 'Subscription request not found'; end if;

    select * into plan from public.subscription_plans where id=req.plan_id;
    if not found then raise exception 'Subscription plan not found'; end if;

    select * into cfg from public.invoice_settings limit 1;
    if not found then raise exception 'Invoice settings are not configured'; end if;

    select email into buyer_mail from auth.users where id=new.user_id;

    -- Plan price is treated as VAT-inclusive to preserve the exact charged total.
    rate:=cfg.vat_rate;
    subtotal:=round(new.amount_sar/(1+(rate/100)),2);
    tax:=round(new.amount_sar-subtotal,2);
    inv_no:='MYR-'||to_char(now() at time zone 'UTC','YYYYMM')||'-'||lpad(nextval('public.mi3yar_invoice_number_seq')::text,7,'0');

    insert into public.invoices(
      invoice_number,payment_transaction_id,subscription_request_id,user_id,buyer_email,
      seller_legal_name,seller_tax_number,seller_address,seller_email,
      description,subtotal_sar,vat_rate,vat_amount_sar,total_sar,currency
    ) values(
      inv_no,new.id,req.id,new.user_id,buyer_mail,
      cfg.seller_legal_name,cfg.seller_tax_number,cfg.seller_address,cfg.seller_email,
      'اشتراك مِعيار - '||plan.name,subtotal,rate,tax,new.amount_sar,new.currency
    )
    on conflict(payment_transaction_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_issue_invoice_for_paid_transaction on public.payment_transactions;
create trigger trg_issue_invoice_for_paid_transaction
after update of status on public.payment_transactions
for each row execute function public.issue_invoice_for_paid_transaction();

commit;
