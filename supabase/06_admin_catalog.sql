-- Mi3yar Phase 5: specialty catalog
-- Additive migration; take a backup before applying.
begin;

create table if not exists public.specialties (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.specialties enable row level security;

drop policy if exists "mi3yar_specialties_read" on public.specialties;
create policy "mi3yar_specialties_read"
on public.specialties for select to anon, authenticated
using (is_active or public.is_staff());

drop policy if exists "mi3yar_specialties_manage" on public.specialties;
create policy "mi3yar_specialties_manage"
on public.specialties for all to authenticated
using (public.is_staff())
with check (public.is_staff());

-- Read access for staff directory is restricted to authenticated staff.
drop policy if exists "mi3yar_profiles_staff_directory" on public.profiles;
create policy "mi3yar_profiles_staff_directory"
on public.profiles for select to authenticated
using (public.is_staff());

commit;
