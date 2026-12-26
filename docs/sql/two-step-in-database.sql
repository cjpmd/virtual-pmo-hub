-- Two-step verification enforced in the database (26/12/2026). For Chris: run it in the Supabase SQL
-- editor. Same SQL as migration 20261226150000_two_step_in_database.
--
-- The problem: the app asks for the code, but the database only insisted on it when the organisation
-- requires two-step. Someone with a stolen password could read and change data through the API without
-- the code. Now nobody who has set up an authenticator app gets any organisation's data on a password
-- session until the code is entered.
--
-- Who is affected: only people with a verified authenticator app (nobody on production on 26/12/2026).
-- Microsoft sign-ins are unchanged. Their own profile stays readable, which signing in needs.
-- Lost phone: remove the person's factor in Supabase, Authentication, Users.
--
-- Additive: one new function; 14 functions are replaced, all identical on production to the repo on
-- 26/12/2026. No table, policy or row changes. One transaction. Tests: supabase/tests/access_rules.sql.

begin;

-- 1. Whether this session still owes a code: the person set up an authenticator app and signed in with
-- a password or an emailed link, and hasn't entered the code yet (aal2). Microsoft sessions are left
-- to the customer's own checks, and claims without a session_id (the nightly health readers, GL-17b)
-- aren't a person signing in. PL/pgSQL so its plans are kept: every policy calls it.
create or replace function private.two_step_owed()
returns boolean
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_jwt jsonb := auth.jwt();
begin
  if v_jwt ->> 'session_id' is null or v_jwt ->> 'aal' = 'aal2' then return false; end if;
  if not exists (select 1 from auth.mfa_factors f
                 where f.user_id = (v_jwt ->> 'sub')::uuid and f.status = 'verified') then
    return false;
  end if;
  return not private.session_is_microsoft();
end;
$function$;
revoke execute on function private.two_step_owed() from public, anon, authenticated;

-- 2. The membership helpers that every read and write policy goes through. One condition is added to
-- each; the rest is unchanged.
CREATE OR REPLACE FUNCTION private.my_org_ids(min_role app_role DEFAULT 'viewer'::app_role)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(m.organisation_id), '{}')
  from public.organisation_members m
  where m.profile_id = (select auth.uid()) and m.role >= min_role
    and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = m.organisation_id and ms.access_rules and not private.org_access_ok(m.organisation_id))
      and not (select private.two_step_owed()));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.my_workspace_ids(min_role app_role DEFAULT 'viewer'::app_role)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = x.organisation_id and ms.access_rules and not private.org_access_ok(x.organisation_id))
      and not (select private.two_step_owed()));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.org_role(p_org uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.role from public.organisation_members m
  where m.organisation_id = p_org and m.profile_id = (select auth.uid())
    and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = m.organisation_id and ms.access_rules and not private.org_access_ok(m.organisation_id))
      and not (select private.two_step_owed()));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.workspace_role(p_ws uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when max(r) is null then null
    when not (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = (select w.organisation_id from public.workspaces w where w.id = p_ws) and ms.access_rules and not private.org_access_ok((select w.organisation_id from public.workspaces w where w.id = p_ws)))
      and not (select private.two_step_owed()))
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
$function$;

CREATE OR REPLACE FUNCTION private.my_colleague_ids()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(distinct theirs.profile_id), '{}')
  from public.organisation_members mine
  join public.organisation_members theirs on theirs.organisation_id = mine.organisation_id
  where mine.profile_id = (select auth.uid())
    and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = mine.organisation_id and ms.access_rules and not private.org_access_ok(mine.organisation_id))
      and not (select private.two_step_owed()));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.shares_org_with(p_profile uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.organisation_members mine
    join public.organisation_members theirs on theirs.organisation_id = mine.organisation_id
    where mine.profile_id = (select auth.uid()) and theirs.profile_id = p_profile
      and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = mine.organisation_id and ms.access_rules and not private.org_access_ok(mine.organisation_id))
      and not (select private.two_step_owed()))  -- GL-23
  );
$function$;

CREATE OR REPLACE FUNCTION private.current_resource_id(p_org uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select r.id from public.resources r
  where r.organisation_id = p_org and r.profile_id = (select auth.uid())
    and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))
      and not (select private.two_step_owed()));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.my_resource_ids()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(r.id), '{}') from public.resources r
  where r.profile_id = (select auth.uid())
    and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))
      and not (select private.two_step_owed()));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.is_own_resource(p_resource uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.resources r
                 where r.id = p_resource and r.profile_id = (select auth.uid())
                   and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))
      and not (select private.two_step_owed())));  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.forum_role_of(p_forum uuid)
 RETURNS forum_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when exists (select 1 from public.forums f join public.resources r on r.id = f.chair_resource_id
                 where f.id = p_forum and r.profile_id = (select auth.uid())
                   and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))
      and not (select private.two_step_owed()))) then 'chair'::public.forum_role  -- GL-23
    else (select min(fm.role) from public.forum_members fm join public.resources r on r.id = fm.resource_id
          where fm.forum_id = p_forum and r.profile_id = (select auth.uid())
            and (not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))
      and not (select private.two_step_owed()))) end;  -- GL-23
$function$;

CREATE OR REPLACE FUNCTION private.my_shared_project_ids(min_access text DEFAULT 'view'::text)
 RETURNS uuid[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Fast path: no share names me or a workspace I'm in. Every read policy of 54 project tables calls
  -- this once per statement, so organisations that don't share pay only this lookup (indexed).
  -- Org PMO / admins see every workspace already, so their workspace_members rows don't matter here.
  if not exists (
    select 1 from public.project_shares s
    where s.profile_id = (select auth.uid())
       or s.target_workspace_id in (select wm.workspace_id from public.workspace_members wm
                                    where wm.profile_id = (select auth.uid()))
  ) then
    return '{}';
  end if;
  return (
    select coalesce(array_agg(distinct s.project_id), '{}')
    from public.project_shares s
    join public.organisation_members om
      on om.organisation_id = s.organisation_id and om.profile_id = (select auth.uid())
    where (s.profile_id = (select auth.uid())
           or s.target_workspace_id = any (private.my_workspace_ids(
                case when min_access = 'contribute' then 'contributor' else 'viewer' end::public.app_role)))
      and (min_access = 'view'
           or (s.access = 'contribute' and om.role >= 'contributor'
               and exists (select 1 from public.projects p where p.id = s.project_id and p.archived_at is null)
               and not exists (select 1 from public.workspaces w where w.id = s.workspace_id and w.archived_at is not null)))
      and (not exists (select 1 from public.organisation_join_settings ms
                      where ms.organisation_id = s.organisation_id and ms.access_rules
                        and not private.org_access_ok(s.organisation_id))
      and not (select private.two_step_owed())));  -- GL-23 / GL-24
end;
$function$;

-- 3. The reason shown to the person, the message, and the check on writes.
CREATE OR REPLACE FUNCTION private.org_access_problem(p_org uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when private.two_step_owed() then 'two_step_required'  -- the person's own choice, in every organisation
    when s.organisation_id is null or not s.access_rules then null
    when ((select auth.jwt()) ->> 'session_id') is null then null       -- not a user session
    when s.microsoft_signin_required
         and not (private.session_is_microsoft()
                  and exists (select 1 from public.organisation_join_domains d
                              where d.organisation_id = p_org and d.kind = 'entra_tenant'
                                and d.value = private.auth_entra_tenant()))
      then 'microsoft_signin_required'
    when s.two_step_required and not private.session_is_microsoft()
         and coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2'
      then 'two_step_required'
    when s.session_max_hours is not null
         and coalesce(private.session_started_at(), '-infinity'::timestamptz)
             < now() - make_interval(hours => s.session_max_hours)
      then 'session_expired'
  end
  from (select 1) one
  left join public.organisation_join_settings s on s.organisation_id = p_org;
$function$;

CREATE OR REPLACE FUNCTION private.assert_org_session(p_org uuid)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_problem text := private.org_access_problem(p_org);
begin
  if v_problem = 'microsoft_signin_required' then
    raise exception 'This organisation requires Microsoft sign-in. Sign out, then sign in with Microsoft.'
      using errcode = '42501', hint = v_problem;
  elsif v_problem = 'two_step_required' then
    raise exception 'Two-step verification is needed. Enter the code from your authenticator app to continue.'
      using errcode = '42501', hint = v_problem;
  elsif v_problem = 'session_expired' then
    raise exception 'Your sign-in for this organisation has expired. Sign in again to continue.'
      using errcode = '42501', hint = v_problem;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION private.enforce_org_writable()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if v_org is not null and not private.in_closure()  -- GL-23
     and (exists (select 1 from public.organisation_join_settings ms
                  where ms.organisation_id = v_org and ms.access_rules)
          or private.two_step_owed()) then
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
$function$;

insert into supabase_migrations.schema_migrations (version, name)
values ('20261226150000', 'two_step_in_database') on conflict (version) do nothing;

commit;

-- Check: should show 15 functions and 1 migration.
select (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'private' and (p.prosrc like '%two_step_owed%' or p.proname in ('two_step_owed', 'assert_org_session'))) as functions,
       (select count(*) from supabase_migrations.schema_migrations where version = '20261226150000') as migrations;
