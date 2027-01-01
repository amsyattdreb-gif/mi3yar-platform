-- Fix: authenticated users need SELECT privileges on the profile fields
-- queried by the application. Row-level security still limits which rows
-- they can read through the mi3yar_profiles_select policy.
grant select (id, display_name, role) on public.profiles to authenticated;
