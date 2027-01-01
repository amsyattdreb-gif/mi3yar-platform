-- Mi3yar Phase 34: align subscription schema created by phases 6 and 19.
-- IMPORTANT: run after 07_courses_access_plans.sql and 14_subscription_management.sql,
-- and before 16_payment_confirmation_and_activation.sql.
-- Additive and idempotent. Take a fresh backup before applying in production.

begin;

do $$
begin
  if to_regclass('public.subscription_plans') is null
     or to_regclass('public.user_subscriptions') is null
     or to_regclass('public.subscription_requests') is null then
    raise exception 'Required subscription tables are missing. Apply phases 07 and 14 first.';
  end if;
end;
$$;

-- Phase 07 created these tables before the richer Phase 19 definition.
-- CREATE TABLE IF NOT EXISTS in phase 14 cannot add the missing columns.
alter table public.subscription_plans
  add column if not exists price_sar numeric(10,2) not null default 0,
  add column if not exists updated_at timestamptz not null default now();

-- Phase 07's free seed used NULL duration; the unified paid-plan model needs
-- a concrete duration. Keep the free tier effectively long-lived.
update public.subscription_plans
set duration_days = 3650
where duration_days is null;

alter table public.subscription_plans
  alter column duration_days set default 30,
  alter column duration_days set not null;

-- The frontend creates plans without supplying a code. Preserve existing codes
-- and generate a unique safe code for plans created by the admin UI.
alter table public.subscription_plans
  alter column code set default ('plan-' || replace(gen_random_uuid()::text, '-', ''));

-- Phase 07's user_subscriptions table predates request-linked approvals/payments.
alter table public.user_subscriptions
  add column if not exists request_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.user_subscriptions'::regclass
      and conname = 'user_subscriptions_request_id_fkey'
  ) then
    alter table public.user_subscriptions
      add constraint user_subscriptions_request_id_fkey
      foreign key (request_id)
      references public.subscription_requests(id)
      on delete restrict;
  end if;
end;
$$;

create unique index if not exists user_subscriptions_request_id_uidx
  on public.user_subscriptions(request_id)
  where request_id is not null;

create index if not exists subscription_plans_active_price_idx
  on public.subscription_plans(is_active, price_sar);

-- Keep the frontend's admin writes subject to the existing RLS policies.
grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;
grant select on public.subscription_requests to authenticated;
grant insert, update on public.subscription_requests to authenticated;
grant select on public.user_subscriptions to authenticated;

commit;
