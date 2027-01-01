-- Required for the app to read the signed-in user's role from public.profiles.
-- Safe to run more than once.
grant select (id, display_name, role) on public.profiles to authenticated;

drop policy if exists "mi3yar_profiles_select" on public.profiles;
create policy "mi3yar_profiles_select" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_staff());
