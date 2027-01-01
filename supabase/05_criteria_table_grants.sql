-- MI3YAR: fix the criteria table privilege error.
-- Run once in Supabase SQL Editor using the project's database owner role.
-- Row Level Security policies remain responsible for deciding which rows
-- users can read or modify; these grants only provide table-level privileges.

grant select on table public.criteria to anon, authenticated;
grant insert, update, delete on table public.criteria to authenticated;

-- Keep the admin role's existing RLS policy in force for writes:
-- mi3yar_criteria_manage (public.is_staff()).
-- Keep the read policy in force:
-- mi3yar_criteria_read (is_active OR public.is_staff()).
