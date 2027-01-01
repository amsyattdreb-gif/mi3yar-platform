-- Mi3yar Phase 6: courses, units and access entitlements
-- Take a fresh backup and test this migration in a staging project first.
begin;

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  specialty_id uuid references public.specialties(id) on delete set null,
  code text not null unique,
  title text not null,
  description text,
  access_level text not null default 'free' check (access_level in ('free','premium')),
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.course_units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  sort_order integer not null default 1,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(course_id, sort_order)
);

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  duration_days integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','active','expired','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

insert into public.subscription_plans(code,name,description,duration_days)
values
 ('free','مجاني','الوصول إلى المقررات المجانية',null),
 ('premium','مميز','الوصول إلى المحتوى المميز عند تفعيل الاشتراك',30)
on conflict (code) do nothing;

create index if not exists courses_specialty_idx on public.courses(specialty_id);
create index if not exists course_units_course_idx on public.course_units(course_id,sort_order);
create index if not exists user_subscriptions_user_status_idx on public.user_subscriptions(user_id,status);

alter table public.courses enable row level security;
alter table public.course_units enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.user_subscriptions enable row level security;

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
    join public.subscription_plans sp on sp.id = us.plan_id
    where us.user_id = auth.uid()
      and us.status = 'active'
      and sp.code = 'premium'
      and (us.starts_at is null or us.starts_at <= now())
      and (us.ends_at is null or us.ends_at > now())
  );
$$;

drop policy if exists "mi3yar_courses_read" on public.courses;
create policy "mi3yar_courses_read"
on public.courses for select to anon, authenticated
using (is_published and (access_level = 'free' or public.has_active_premium()) or public.is_staff());

drop policy if exists "mi3yar_courses_manage" on public.courses;
create policy "mi3yar_courses_manage"
on public.courses for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_course_units_read" on public.course_units;
create policy "mi3yar_course_units_read"
on public.course_units for select to anon, authenticated
using (
  public.is_staff() or exists (
    select 1 from public.courses c
    where c.id = course_id and c.is_published
      and (c.access_level = 'free' or public.has_active_premium())
  )
);

drop policy if exists "mi3yar_course_units_manage" on public.course_units;
create policy "mi3yar_course_units_manage"
on public.course_units for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_plans_read" on public.subscription_plans;
create policy "mi3yar_plans_read"
on public.subscription_plans for select to anon, authenticated
using (is_active or public.is_staff());

drop policy if exists "mi3yar_plans_manage" on public.subscription_plans;
create policy "mi3yar_plans_manage"
on public.subscription_plans for all to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists "mi3yar_user_subscriptions_read" on public.user_subscriptions;
create policy "mi3yar_user_subscriptions_read"
on public.user_subscriptions for select to authenticated
using (user_id = auth.uid() or public.is_staff());

drop policy if exists "mi3yar_user_subscriptions_manage" on public.user_subscriptions;
create policy "mi3yar_user_subscriptions_manage"
on public.user_subscriptions for all to authenticated
using (public.is_staff())
with check (public.is_staff());

commit;
