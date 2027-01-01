-- MI3YAR: assign the confirmed primary owner account.
-- Run once in Supabase SQL Editor as project owner.
-- This changes only the role of the existing account matching this email.
begin;

do $$
declare
  v_user_id uuid;
  v_updated integer;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower('manzouribn@gmail.com');

  if v_user_id is null then
    raise exception 'No Supabase Auth user found for the confirmed owner email.';
  end if;

  update public.profiles
  set role = 'owner'
  where id = v_user_id;

  get diagnostics v_updated = row_count;

  if v_updated <> 1 then
    raise exception 'Expected exactly one existing profile row; updated % rows. No owner assignment completed.', v_updated;
  end if;
end $$;

commit;

-- Verify:
select p.id, p.display_name, p.role
from public.profiles p
join auth.users u on u.id = p.id
where lower(u.email) = lower('manzouribn@gmail.com');
