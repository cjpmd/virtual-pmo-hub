-- Remove the cmcdonald002@dundee.ac.uk account so it can sign up again as a new customer (09/12/2026).
-- Destructive, so Chris runs it in the Supabase SQL editor (CLAUDE.md), not the Supabase tool.
--
-- What the account is today: PMO in the demo organisation "ORMO" (added by docs/sql/0-1-e2e-user.sql:
-- it is the e2e suite's E2E_EMAIL user) and the only admin of "E2E 2.1 Test Organisation" (the e2e
-- suite's own organisation, trial to 10/11/2027). Microsoft and email + password identities.
--
-- How: the account goes through the normal closure path (public.close_my_account, GL-11), run as that
-- user, so memberships end, what was theirs is anonymised and the profile becomes a "Former member"
-- tombstone, exactly as "Close your account" in Settings does. Closure is refused while it is the last
-- admin of an organisation, so chrisjpmcdonald@gmail.com becomes an admin of the E2E organisation
-- first (it keeps an admin and isn't orphaned). The claims set below only say who is acting; every
-- check in close_my_account still runs.
--
-- Dry run on production 09/12/2026 (inside a block that always rolls back): closure succeeded,
-- 2 memberships ended, the E2E organisation had 1 admin (chrisjpmcdonald@gmail.com) afterwards.
--
-- After this: the e2e suite's E2E_EMAIL / E2E_PASSWORD in .env.local no longer sign in. Point them at
-- another test account (and re-run docs/sql/0-1-e2e-user.sql for it) before the next e2e run.

-- Section 1: run this whole block in one go.
begin;

insert into public.organisation_members (organisation_id, profile_id, role)
select o.id, p.id, 'admin'
from public.organisations o, public.profiles p
where o.name = 'E2E 2.1 Test Organisation' and lower(p.email) = 'chrisjpmcdonald@gmail.com'
on conflict (organisation_id, profile_id) do update set role = 'admin';

select set_config('request.jwt.claims', jsonb_build_object(
         'sub', u.id, 'role', 'authenticated',
         'amr', jsonb_build_array(jsonb_build_object('method', 'password',
                                                     'timestamp', extract(epoch from now())::bigint)))::text,
       true)
from auth.users u where lower(u.email) = 'cmcdonald002@dundee.ac.uk';

select public.close_my_account('cmcdonald002@dundee.ac.uk');   -- expect {"organisations": 2, ...}

commit;

-- Section 2: delete the sign-in itself. Easiest in the dashboard: Authentication → Users → find
-- cmcdonald002@dundee.ac.uk → ⋯ → Delete user (its sessions, Microsoft identity and password go with it).
-- Or here (the same thing):
-- delete from auth.users where lower(email) = 'cmcdonald002@dundee.ac.uk';

-- Check (expect 0 and 0):
-- select (select count(*) from auth.users where lower(email) = 'cmcdonald002@dundee.ac.uk') as auth_users,
--        (select count(*) from public.profiles where lower(email) = 'cmcdonald002@dundee.ac.uk') as live_profiles;
