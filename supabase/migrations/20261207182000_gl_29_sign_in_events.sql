-- GL-29: sign-in history and member sign-in details for organisation admins.
-- Applied by Claude after local tests (approved 07/12/2026).
--
-- Supabase no longer writes auth.audit_log_entries (0 rows on production, 07/12/2026), so ORMO keeps
-- its own record. Supabase Auth writes one auth.mfa_amr_claims row per sign-in method on a session
-- (password, oauth = Microsoft, otp/recovery, totp for a two-step code), and deletes the session on
-- sign-out or expiry. Two triggers copy those moments into private.sign_in_events:
--   signed_in      a password, Microsoft, magic-link or recovery sign-in (a new session)
--   step_up        a two-step code entered on an existing session (totp)
--   session_ended  the session was signed out or removed
-- Both triggers swallow every error, so recording can never stop anyone signing in or out.
-- Failed sign-ins aren't recorded: Supabase Auth doesn't write them to the database.
-- Kept 13 months (daily job vpmo-prune-sign-in-events); removed with the person's auth user when an
-- account is closed (cascade). Admins see events of their organisation's current members from the
-- day each joined.

-- ---------------------------------------------------------------------------------------------
-- 1. Store
-- ---------------------------------------------------------------------------------------------
create table private.sign_in_events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid,
  event text not null check (event in ('signed_in', 'step_up', 'session_ended')),
  method text,
  ip inet,
  user_agent text,
  aal text,
  occurred_at timestamptz not null default now()
);
create index sign_in_events_profile_idx on private.sign_in_events (profile_id, occurred_at desc);
create index sign_in_events_occurred_idx on private.sign_in_events (occurred_at);
revoke all on private.sign_in_events from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Capture (fail-open)
-- ---------------------------------------------------------------------------------------------
create function private.record_sign_in_method()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
begin
  begin
    select x.user_id, x.ip, x.user_agent, x.aal::text as aal into s
    from auth.sessions x where x.id = new.session_id;
    if s.user_id is not null then
      insert into private.sign_in_events (profile_id, session_id, event, method, ip, user_agent, aal, occurred_at)
      values (s.user_id, new.session_id,
              case when new.authentication_method in ('totp', 'webauthn', 'phone', 'mfa/totp', 'mfa/phone', 'mfa/webauthn')
                   then 'step_up' else 'signed_in' end,
              new.authentication_method, s.ip, left(s.user_agent, 400), s.aal, coalesce(new.created_at, now()));
    end if;
  exception when others then
    null;  -- never block a sign-in
  end;
  return null;
end;
$$;
revoke execute on function private.record_sign_in_method() from public, anon, authenticated;

create function private.record_session_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    if exists (select 1 from auth.users u where u.id = old.user_id) then
      insert into private.sign_in_events (profile_id, session_id, event, ip, user_agent, aal)
      values (old.user_id, old.id, 'session_ended', old.ip, left(old.user_agent, 400), old.aal::text);
    end if;
  exception when others then
    null;  -- never block a sign-out
  end;
  return null;
end;
$$;
revoke execute on function private.record_session_end() from public, anon, authenticated;

create trigger zz_ormo_record_sign_in after insert on auth.mfa_amr_claims
  for each row execute function private.record_sign_in_method();
create trigger zz_ormo_record_session_end after delete on auth.sessions
  for each row execute function private.record_session_end();

-- ---------------------------------------------------------------------------------------------
-- 3. Reads for organisation admins
-- ---------------------------------------------------------------------------------------------
-- Per member: two-step set up, and how and when they last signed in.
create function public.org_member_security(p_organisation_id uuid)
returns table (profile_id uuid, two_step_enabled boolean, last_sign_in_at timestamptz,
               last_sign_in_method text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.profile_id,
         exists (select 1 from auth.mfa_factors f
                 where f.user_id = m.profile_id and f.status = 'verified'),
         coalesce(e.occurred_at, u.last_sign_in_at),
         e.method
  from public.organisation_members m
  left join auth.users u on u.id = m.profile_id
  left join lateral (
    select x.occurred_at, x.method from private.sign_in_events x
    where x.profile_id = m.profile_id and x.event = 'signed_in'
    order by x.occurred_at desc limit 1
  ) e on true
  where m.organisation_id = p_organisation_id
    and private.has_org_role(p_organisation_id, 'admin');
$$;
revoke execute on function public.org_member_security(uuid) from public, anon;
grant execute on function public.org_member_security(uuid) to authenticated;

-- Sign-in events of current members since each joined, newest first (at most 5,000).
create function public.org_sign_in_events(p_organisation_id uuid, p_from timestamptz, p_to timestamptz)
returns table (occurred_at timestamptz, profile_id uuid, display_name text, event text, method text,
               ip text, user_agent text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.occurred_at, e.profile_id, p.display_name, e.event, e.method, host(e.ip), e.user_agent
  from private.sign_in_events e
  join public.organisation_members m
    on m.profile_id = e.profile_id and m.organisation_id = p_organisation_id
  join public.profiles p on p.id = e.profile_id
  where private.has_org_role(p_organisation_id, 'admin')
    and e.occurred_at >= greatest(m.created_at, coalesce(p_from, '-infinity'::timestamptz))
    and e.occurred_at < coalesce(p_to, 'infinity'::timestamptz)
  order by e.occurred_at desc
  limit 5000;
$$;
revoke execute on function public.org_sign_in_events(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.org_sign_in_events(uuid, timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. Retention: 13 months (daily, 03:50 UTC)
-- ---------------------------------------------------------------------------------------------
create function private.prune_sign_in_events()
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from private.sign_in_events where occurred_at < now() - interval '13 months' returning 1
  )
  select count(*)::integer from gone;
$$;
revoke execute on function private.prune_sign_in_events() from public, anon, authenticated;

do $mig$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vpmo-prune-sign-in-events', '50 3 * * *',
      'select private.prune_sign_in_events()');
  end if;
end
$mig$;
