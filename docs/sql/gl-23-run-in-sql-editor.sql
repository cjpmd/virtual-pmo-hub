-- GL-23 Require Microsoft sign-in: run this whole file once in the Supabase SQL editor.
-- One transaction: it all applies or nothing does. Nothing changes for any organisation until
-- an admin switches the setting on (default off). Checked 07/12/2026: the 14 functions and the
-- policy it replaces are identical on production to the repo (md5 of their source).
begin;

-- =============================================================================================
-- GL-23 Require Microsoft sign-in (per organisation)                                           
-- =============================================================================================
-- What it does
--   An organisation admin can switch on "Require Microsoft sign-in". From then on, a member of
--   that organisation reaches its data only with a session that came from Microsoft sign-in,
--   from one of the organisation's Entra tenants (organisation_join_domains, kind 'entra_tenant',
--   which can only be added from an admin's own Microsoft sign-in). Email + password sessions
--   (and password-reset sessions) see nothing of that organisation and can't write to it.
--   Effect: when a customer disables a leaver in Entra, the leaver can't sign in with Microsoft,
--   and a password they once set on ORMO no longer opens the organisation. Their current
--   Microsoft session lasts until it expires (Supabase session limits, GL-24).
--
-- How it is enforced (database, not UI)
--   1. private.org_access_ok(org): true when the organisation doesn't require Microsoft sign-in,
--      or the caller's JWT has an 'oauth' entry in amr and their Microsoft identity's tenant is
--      one of the organisation's tenants. Only the Azure provider uses oauth here.
--   2. Every membership helper that RLS and the definer RPCs use filters on it: org_role (so
--      is_org_member, has_org_role, assert_org_admin), my_org_ids, my_workspace_ids,
--      workspace_role (so is_workspace_member, has_workspace_role), my_colleague_ids,
--      shares_org_with, my_resource_ids, current_resource_id, is_own_resource. Reads are
--      covered because all 397+ policies go through these helpers (audit 07/12/2026: no policy
--      reads organisation_members or workspace_members directly).
--   3. private.enforce_org_writable (the zz_org_read_only trigger on every organisation table)
--      refuses a signed-in user's write when org_access_ok is false. This covers the definer
--      RPCs that check membership by reading organisation_members themselves (create_invites,
--      accept_invite, decide_join_request, seed_sample_data, remove_sample_data,
--      seed_nhs_sample_data) without rewriting them. Account closure (in_closure) is exempt,
--      so a person can still close their own account; system writes are exempt as before.
--
-- DECISION FOR CHRIS: system reads under an admin's claims
--   GL-17b reads health under RLS by setting request.jwt.claims to {sub, role} of an admin.
--   Those claims have no amr, so a strict check would make the health refresh read nothing for
--   an organisation that requires Microsoft sign-in. Proposal: a JWT with no session_id is not
--   a user session and is not subject to the check. Every token Supabase Auth issues to a person
--   carries session_id and amr; request.jwt.claims can't be set from the API (it comes only from
--   the verified JWT, or from our own definer code), so this trusts exactly what auth.uid()
--   already trusts. It is not a session setting a user can turn on. Alternative if you'd rather
--   not: GL-17b adds amr and a session_id to its impersonated claims and picks an admin whose
--   Microsoft tenant matches; more code, same result.
--
-- Lock-out protection
--   - Switching it on needs at least one Entra tenant on the organisation and the admin's own
--     current session must already satisfy it.
--   - The last Entra tenant can't be removed while it's on.
--   - Switching it off needs a session that satisfies it (that's the point: a password session
--     can't undo it). Recovery if a customer's tenant changes: Chris runs
--       update public.organisation_join_settings set microsoft_signin_required = false
--       where organisation_id = '<org>';
--     in the SQL editor (a system write).
--   - The demo organisation can't switch it on.
--
-- Cost: one extra stable function call per membership row (people have 1–3), inside helpers
-- already evaluated once per statement as initplans. Measure signed-in reads as in docs/perf.md
-- after applying to the local Postgres.
--
-- Nothing here is destructive. Every function change is CREATE OR REPLACE with the same
-- signature, copied from its latest migration with one added condition (marked "-- GL-23").
-- =============================================================================================

-- ---------------------------------------------------------------------------------------------
-- 1. Setting
-- ---------------------------------------------------------------------------------------------
alter table public.organisation_join_settings
  add column microsoft_signin_required boolean not null default false,
  add column microsoft_signin_changed_at timestamptz,
  add column microsoft_signin_changed_by uuid references public.profiles (id) on delete set null;

create index organisation_join_settings_ms_changed_by_idx
  on public.organisation_join_settings (microsoft_signin_changed_by);

comment on column public.organisation_join_settings.microsoft_signin_required is
  'GL-23: members reach this organisation only with a Microsoft session from one of its Entra tenants.';

-- ---------------------------------------------------------------------------------------------
-- 2. The check
-- ---------------------------------------------------------------------------------------------
create function private.session_is_microsoft()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select bool_or(a ->> 'method' = 'oauth')
    from jsonb_array_elements(
      case when jsonb_typeof((select auth.jwt()) -> 'amr') = 'array'
           then (select auth.jwt()) -> 'amr' else '[]'::jsonb end) a
  ), false);
$$;
revoke execute on function private.session_is_microsoft() from public, anon;
grant execute on function private.session_is_microsoft() to authenticated, service_role;

create function private.org_access_ok(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not coalesce((select s.microsoft_signin_required from public.organisation_join_settings s
                       where s.organisation_id = p_org), false)
      or ((select auth.jwt()) ->> 'session_id') is null          -- not a user session (see header)
      or (private.session_is_microsoft()
          and exists (select 1 from public.organisation_join_domains d
                      where d.organisation_id = p_org and d.kind = 'entra_tenant'
                        and d.value = private.auth_entra_tenant()));
$$;
revoke execute on function private.org_access_ok(uuid) from public, anon;
grant execute on function private.org_access_ok(uuid) to authenticated, service_role;

create function private.assert_org_session(p_org uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.org_access_ok(p_org) then
    raise exception 'This organisation requires Microsoft sign-in. Sign out, then sign in with Microsoft.'
      using errcode = '42501', hint = 'microsoft_signin_required';
  end if;
end;
$$;
revoke execute on function private.assert_org_session(uuid) from public, anon;
grant execute on function private.assert_org_session(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 3. Membership helpers (latest definitions, one condition added each)
-- ---------------------------------------------------------------------------------------------
create or replace function private.org_role(p_org uuid)
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role from public.organisation_members m
  where m.organisation_id = p_org and m.profile_id = (select auth.uid())
    and private.org_access_ok(m.organisation_id);  -- GL-23
$$;

create or replace function private.my_org_ids(min_role public.app_role default 'viewer')
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(m.organisation_id), '{}')
  from public.organisation_members m
  where m.profile_id = (select auth.uid()) and m.role >= min_role
    and private.org_access_ok(m.organisation_id);  -- GL-23
$$;

create or replace function private.my_workspace_ids(min_role public.app_role default 'viewer')
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct x.workspace_id), '{}')
  from (
    select wm.workspace_id, wm.organisation_id from public.workspace_members wm
    where wm.profile_id = (select auth.uid()) and wm.role >= min_role
    union all
    select w.id, w.organisation_id from public.workspaces w
    join public.organisation_members om on om.organisation_id = w.organisation_id
    where om.profile_id = (select auth.uid()) and om.role >= 'pmo' and om.role >= min_role
  ) x
  where (min_role = 'viewer'
     or not exists (select 1 from public.workspaces a where a.id = x.workspace_id and a.archived_at is not null))
    and private.org_access_ok(x.organisation_id);  -- GL-23
$$;

create or replace function private.workspace_role(p_ws uuid)
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when max(r) is null then null
    when not private.org_access_ok((select w.organisation_id from public.workspaces w where w.id = p_ws))
      then null  -- GL-23
    when exists (select 1 from public.workspaces w where w.id = p_ws and w.archived_at is not null)
      then least(max(r), 'viewer'::public.app_role)
    else max(r)
  end
  from (
    select wm.role as r from public.workspace_members wm
    where wm.workspace_id = p_ws and wm.profile_id = (select auth.uid())
    union all
    select om.role from public.workspaces w
    join public.organisation_members om on om.organisation_id = w.organisation_id
    where w.id = p_ws and om.profile_id = (select auth.uid()) and om.role >= 'pmo'
  ) roles;
$$;

create or replace function private.my_colleague_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct theirs.profile_id), '{}')
  from public.organisation_members mine
  join public.organisation_members theirs on theirs.organisation_id = mine.organisation_id
  where mine.profile_id = (select auth.uid())
    and private.org_access_ok(mine.organisation_id);  -- GL-23
$$;

create or replace function private.shares_org_with(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organisation_members mine
    join public.organisation_members theirs on theirs.organisation_id = mine.organisation_id
    where mine.profile_id = (select auth.uid()) and theirs.profile_id = p_profile
      and private.org_access_ok(mine.organisation_id)  -- GL-23
  );
$$;

create or replace function private.my_resource_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(r.id), '{}') from public.resources r
  where r.profile_id = (select auth.uid())
    and private.org_access_ok(r.organisation_id);  -- GL-23
$$;

create or replace function private.current_resource_id(p_org uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select r.id from public.resources r
  where r.organisation_id = p_org and r.profile_id = (select auth.uid())
    and private.org_access_ok(r.organisation_id);  -- GL-23
$$;

create or replace function private.is_own_resource(p_resource uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.resources r
                 where r.id = p_resource and r.profile_id = (select auth.uid())
                   and private.org_access_ok(r.organisation_id));  -- GL-23
$$;

-- Clearer message for admin RPCs than "Only an organisation admin can do this".
create or replace function private.assert_org_admin(p_org uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_session(p_org);  -- GL-23
  if not private.has_org_role(p_org, 'admin') then
    raise exception 'Only an organisation admin can do this' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Writes: the zz_org_read_only trigger (latest definition: GL-11), one block added
-- ---------------------------------------------------------------------------------------------
create or replace function private.enforce_org_writable()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_col text := coalesce(tg_argv[0], 'organisation_id');
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_org uuid;
begin
  if private.is_system_write() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  v_org := coalesce(v_new ->> v_col, v_old ->> v_col)::uuid;
  if v_org is not null and not private.in_closure() then  -- GL-23
    perform private.assert_org_session(v_org);
  end if;
  if v_org is not null and not private.organisation_is_writable(v_org)
     and not private.read_only_write_allowed(tg_table_name, tg_op, v_old, v_new)
     and not private.in_closure() then  -- GL-11
    perform private.assert_org_writable(v_org);
  end if;
  if tg_op = 'UPDATE' and (v_old ->> v_col) is distinct from (v_new ->> v_col) then
    perform private.assert_org_writable((v_old ->> v_col)::uuid);
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
-- Checked 07/12/2026: GL-4 put the trigger on every public table with organisation_id
-- (organisation_join_settings and organisation_join_domains included) and read_only_mode.sql
-- fails if one is missing. Exempt tables: audit_log, organisation_subscriptions,
-- organisation_deletions, notifications and terms_acceptances are read through my_org_ids
-- (covered); user_favourites is read by owner alone, fixed below.

-- Own-row policy that doesn't go through a membership helper (the generated test in the
-- footer fails on any other).
alter policy user_favourites_select on public.user_favourites
  using (profile_id = (select auth.uid())
         and organisation_id = any ((select private.my_org_ids())::uuid[]));  -- GL-23

-- ---------------------------------------------------------------------------------------------
-- 5. Admin RPC and guard
-- ---------------------------------------------------------------------------------------------
create function public.set_microsoft_signin_required(p_organisation_id uuid, p_required boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_admin(p_organisation_id);
  if exists (select 1 from public.organisations o where o.id = p_organisation_id and o.is_demo) then
    raise exception 'The demo organisation can''t require Microsoft sign-in' using errcode = '42501';
  end if;
  if p_required then
    if not exists (select 1 from public.organisation_join_domains d
                   where d.organisation_id = p_organisation_id and d.kind = 'entra_tenant') then
      raise exception 'Add your Microsoft organisation (Entra tenant) first, from Settings › Members.'
        using errcode = 'P0001', hint = 'entra_tenant_missing';
    end if;
    if not (private.session_is_microsoft()
            and exists (select 1 from public.organisation_join_domains d
                        where d.organisation_id = p_organisation_id and d.kind = 'entra_tenant'
                          and d.value = private.auth_entra_tenant())) then
      raise exception 'Sign in with Microsoft, from your organisation''s tenant, before switching this on.'
        using errcode = 'P0001', hint = 'microsoft_session_needed';
    end if;
  end if;
  insert into public.organisation_join_settings
    (organisation_id, microsoft_signin_required, microsoft_signin_changed_at, microsoft_signin_changed_by,
     updated_by, updated_at)
  values (p_organisation_id, p_required, now(), (select auth.uid()), (select auth.uid()), now())
  on conflict (organisation_id) do update
    set microsoft_signin_required = excluded.microsoft_signin_required,
        microsoft_signin_changed_at = now(), microsoft_signin_changed_by = excluded.microsoft_signin_changed_by,
        updated_by = excluded.updated_by, updated_at = now();
  perform private.write_audit(p_organisation_id, 'join_settings.changed', 'organisation_join_settings',
                              p_organisation_id, jsonb_build_object('microsoft_signin_required', p_required));
end;
$$;
revoke execute on function public.set_microsoft_signin_required(uuid, boolean) from public, anon;
grant execute on function public.set_microsoft_signin_required(uuid, boolean) to authenticated;

create function private.guard_last_entra_tenant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.in_purge() then return old; end if;
  if old.kind = 'entra_tenant'
     and coalesce((select s.microsoft_signin_required from public.organisation_join_settings s
                   where s.organisation_id = old.organisation_id), false)
     and not exists (select 1 from public.organisation_join_domains d
                     where d.organisation_id = old.organisation_id and d.kind = 'entra_tenant' and d.id <> old.id) then
    raise exception 'Switch off "Require Microsoft sign-in" before removing the last Microsoft organisation.'
      using errcode = 'P0001', hint = 'entra_tenant_required';
  end if;
  return old;
end;
$$;
revoke execute on function private.guard_last_entra_tenant() from public, anon, authenticated;

create trigger organisation_join_domains_guard_last_tenant
  before delete on public.organisation_join_domains
  for each row execute function private.guard_last_entra_tenant();

-- ---------------------------------------------------------------------------------------------
-- 6. What the app shows a person whose session doesn't meet an organisation's rule
--    (without this, a password session looks like "no organisation" and lands on setup).
-- ---------------------------------------------------------------------------------------------
create function public.my_microsoft_signin_blocks()
returns table (organisation_id uuid, organisation_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.name
  from public.organisation_members m
  join public.organisations o on o.id = m.organisation_id
  where m.profile_id = (select auth.uid())
    and not private.org_access_ok(m.organisation_id)
  order by o.name;
$$;
revoke execute on function public.my_microsoft_signin_blocks() from public, anon;
grant execute on function public.my_microsoft_signin_blocks() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tests to add before applying (local Postgres, supabase/tests/microsoft_signin.sql):
--   claims helper: {sub, role, session_id, amr:[{method:'password'}]} vs amr oauth, tenant
--   match / mismatch / no Azure identity, and {sub, role} without session_id.
--   - off: password session reads and writes as today.
--   - on, password session: every RLS table returns 0 rows for that org (generated list, as
--     cross_tenant.sql), every write refused with hint microsoft_signin_required, admin RPCs
--     refused, my_microsoft_signin_blocks lists the org, close_my_account still works.
--   - on, Microsoft session, matching tenant: unchanged access.
--   - on, Microsoft session, other tenant: refused.
--   - a person in two organisations, only one requiring it: the other is unaffected.
--   - GL-17b refresh (no session_id) still reads the org's health; health_current_mismatches 0.
--   - set_microsoft_signin_required: refused without a tenant, refused from a password session,
--     refused for the demo org; last tenant can't be removed while on.
--   - cross_tenant.sql: cases for the two new public functions; read_only_mode.sql and
--     organisation_purge.sql still pass.
-- =============================================================================================

insert into supabase_migrations.schema_migrations (version, name)
values ('20261207160000', 'gl_23_require_microsoft_signin');

commit;

-- After it commits, run this check. Expect: 3 new columns, 3 new private functions,
-- 2 new public functions closed to anon, the trigger, and the history row.
select 'columns' as what, count(*)::text as result from information_schema.columns
 where table_schema = 'public' and table_name = 'organisation_join_settings'
   and column_name like 'microsoft_signin%'
union all select 'private functions', count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'private' and p.proname in ('session_is_microsoft', 'org_access_ok', 'assert_org_session')
union all select 'public functions', count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('set_microsoft_signin_required', 'my_microsoft_signin_blocks')
union all select 'anon can run new public functions', bool_or(has_function_privilege('anon', p.oid, 'execute'))::text
 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('set_microsoft_signin_required', 'my_microsoft_signin_blocks')
union all select 'tenant guard trigger', count(*)::text from pg_trigger where tgname = 'organisation_join_domains_guard_last_tenant'
union all select 'organisations requiring it', count(*)::text from public.organisation_join_settings where microsoft_signin_required
union all select 'history row', count(*)::text from supabase_migrations.schema_migrations where version = '20261207160000';
-- Expected: columns 3, private functions 3, public functions 2, anon false, trigger 1,
-- organisations requiring it 0, history row 1.
