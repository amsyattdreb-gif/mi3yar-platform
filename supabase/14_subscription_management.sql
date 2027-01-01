-- Mi3yar Phase 19: subscription plans, requests, and controlled manual approval.
-- This phase does NOT charge cards or verify external transfers automatically.
-- Run after profiles, notifications, and the existing is_staff() helper are installed.

begin;

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text,
  price_sar numeric(10,2) not null check (price_sar >= 0),
  duration_days integer not null check (duration_days between 1 and 3650),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  payment_reference text,
  notes text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  request_id uuid unique references public.subscription_requests(id) on delete restrict,
  status text not null default 'active'
    check (status in ('active','expired','cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists subscription_requests_user_idx
  on public.subscription_requests(user_id,created_at desc);
create index if not exists subscription_requests_status_idx
  on public.subscription_requests(status,created_at desc);
create index if not exists user_subscriptions_user_end_idx
  on public.user_subscriptions(user_id,ends_at desc);

alter table public.subscription_plans enable row level security;
alter table public.subscription_requests enable row level security;
alter table public.user_subscriptions enable row level security;

drop policy if exists "mi3yar_plans_read_active" on public.subscription_plans;
create policy "mi3yar_plans_read_active"
on public.subscription_plans for select to authenticated
using (is_active or public.is_staff());

drop policy if exists "mi3yar_plans_staff_manage" on public.subscription_plans;
create policy "mi3yar_plans_staff_manage"
on public.subscription_plans for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_subscription_requests_read" on public.subscription_requests;
create policy "mi3yar_subscription_requests_read"
on public.subscription_requests for select to authenticated
using (user_id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_subscription_requests_insert_own" on public.subscription_requests;
create policy "mi3yar_subscription_requests_insert_own"
on public.subscription_requests for insert to authenticated
with check (
  user_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

drop policy if exists "mi3yar_subscription_requests_staff_update" on public.subscription_requests;
create policy "mi3yar_subscription_requests_staff_update"
on public.subscription_requests for update to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_user_subscriptions_read" on public.user_subscriptions;
create policy "mi3yar_user_subscriptions_read"
on public.user_subscriptions for select to authenticated
using (user_id = auth.uid() or public.is_staff());

revoke insert, update, delete on public.user_subscriptions from anon, authenticated;
grant select on public.user_subscriptions to authenticated;
grant select, insert on public.subscription_requests to authenticated;
grant update on public.subscription_requests to authenticated;
grant select on public.subscription_plans to authenticated;
grant insert, update on public.subscription_plans to authenticated;

-- Central entitlement check used by premium-course access and timed exam start.
create or replace function public.has_active_premium()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_subscriptions us
    where us.user_id = auth.uid()
      and us.status = 'active'
      and us.starts_at <= now()
      and us.ends_at > now()
  );
$$;

revoke all on function public.has_active_premium() from public;
grant execute on function public.has_active_premium() to authenticated;

create or replace function public.review_subscription_request(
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
  r public.subscription_requests%rowtype;
  p public.subscription_plans%rowtype;
  new_subscription_id uuid;
  start_time timestamptz := now();
begin
  if auth.uid() is null or not public.is_staff() then
    raise exception 'Staff permission required';
  end if;
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid review status';
  end if;

  select * into r
  from public.subscription_requests
  where id = p_request_id
  for update;
  if not found then raise exception 'Subscription request not found'; end if;
  if r.status <> 'pending' then raise exception 'Request has already been reviewed'; end if;

  select * into p from public.subscription_plans where id = r.plan_id;
  if not found then raise exception 'Subscription plan not found'; end if;

  update public.subscription_requests
  set status = p_status,
      reviewed_by = auth.uid(),
      reviewed_at = start_time,
      review_notes = nullif(trim(coalesce(p_review_notes,'')),'')
  where id = r.id;

  if p_status = 'approved' then
    if not p.is_active then raise exception 'This plan is inactive'; end if;

    update public.user_subscriptions
    set status = 'expired'
    where user_id = r.user_id and status = 'active' and ends_at > start_time;

    insert into public.user_subscriptions(
      user_id,plan_id,request_id,status,starts_at,ends_at
    )
    values(
      r.user_id,p.id,r.id,'active',start_time,
      start_time + make_interval(days => p.duration_days)
    )
    returning id into new_subscription_id;

    insert into public.notifications(user_id,type,title,body,entity_id)
    values(
      r.user_id,'system','تم تفعيل اشتراكك في مِعيار',
      'تم اعتماد طلبك وتفعيل باقة ' || p.name || '.',
      new_subscription_id
    );
  else
    insert into public.notifications(user_id,type,title,body,entity_id)
    values(
      r.user_id,'system','تحديث طلب الاشتراك',
      'تم رفض طلب الاشتراك. يمكنك مراجعة الملاحظات أو التواصل مع الإدارة.',
      r.id
    );
  end if;

  return jsonb_build_object(
    'request_id',r.id,
    'status',p_status,
    'subscription_id',new_subscription_id
  );
end;
$$;

revoke all on function public.review_subscription_request(uuid,text,text) from public;
grant execute on function public.review_subscription_request(uuid,text,text) to authenticated;

commit;
