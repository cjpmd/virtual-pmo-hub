-- GL-23b: report access and cost follow-ups to GL-23. Run this whole file once in the Supabase
-- SQL editor. One transaction. Replaces 13 functions with the same signatures; nothing dropped.
-- Checked 07/12/2026: every function it replaces is identical on production to the version it
-- was written from (md5 of source).
begin;

-- GL-23b: follow-ups to GL-23 (require Microsoft sign-in), found after it was applied.
--
-- 1. Report access. Report visibility (reports, report_snapshots and everything read through
--    private.can_view_report, including the report-pdfs bucket) also grants access by forum role
--    and by "I created it", and neither went through the membership helpers GL-23 changed. With the
--    rule on, a forum member or the report's creator on a password session could still read the
--    organisation's reports (supabase/tests/microsoft_signin.sql). forum_role_of, can_view_report
--    and can_edit_report now apply the rule too. Writes were already refused by the trigger.
--
-- 2. Cost. GL-23 called private.org_access_ok (SECURITY DEFINER, so never inlined) for every
--    membership row, which made private.my_workspace_ids about 0.14 ms a call instead of 0.02 ms
--    on the local Postgres, even for organisations without the rule. Each helper now checks the
--    setting inline first and calls org_access_ok only for an organisation that has the rule on:
--    0.025 ms a call with the rule off. The read-only trigger does the same.
--
-- Every function is its live definition (md5-identical to production on 07/12/2026, after GL-23)
-- with only those changes. Behaviour is otherwise identical. Nothing is dropped.

CREATE OR REPLACE FUNCTION private.current_resource_id(p_org uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select r.id from public.resources r
  where r.organisation_id = p_org and r.profile_id = (select auth.uid())
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id));  -- GL-23
$function$
;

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
     and exists (select 1 from public.organisation_join_settings ms
                 where ms.organisation_id = v_org and ms.microsoft_signin_required) then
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
$function$
;

CREATE OR REPLACE FUNCTION private.is_own_resource(p_resource uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.resources r
                 where r.id = p_resource and r.profile_id = (select auth.uid())
                   and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id)));  -- GL-23
$function$
;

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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = mine.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(mine.organisation_id));  -- GL-23
$function$
;

CREATE OR REPLACE FUNCTION private.my_org_ids(min_role app_role DEFAULT 'viewer'::app_role)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(m.organisation_id), '{}')
  from public.organisation_members m
  where m.profile_id = (select auth.uid()) and m.role >= min_role
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = m.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(m.organisation_id));  -- GL-23
$function$
;

CREATE OR REPLACE FUNCTION private.my_resource_ids()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(r.id), '{}') from public.resources r
  where r.profile_id = (select auth.uid())
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id));  -- GL-23
$function$
;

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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = x.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(x.organisation_id));  -- GL-23
$function$
;

CREATE OR REPLACE FUNCTION private.org_role(p_org uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.role from public.organisation_members m
  where m.organisation_id = p_org and m.profile_id = (select auth.uid())
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = m.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(m.organisation_id));  -- GL-23
$function$
;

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
      and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = mine.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(mine.organisation_id))  -- GL-23
  );
$function$
;

CREATE OR REPLACE FUNCTION private.workspace_role(p_ws uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when max(r) is null then null
    when not not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = (select w.organisation_id from public.workspaces w where w.id = p_ws) and ms.microsoft_signin_required and not private.org_access_ok((select w.organisation_id from public.workspaces w where w.id = p_ws)))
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
$function$
;


CREATE OR REPLACE FUNCTION private.forum_role_of(p_forum uuid)
 RETURNS forum_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when exists (select 1 from public.forums f join public.resources r on r.id = f.chair_resource_id
                 where f.id = p_forum and r.profile_id = (select auth.uid())
                   and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id))) then 'chair'::public.forum_role  -- GL-23
    else (select min(fm.role) from public.forum_members fm join public.resources r on r.id = fm.resource_id
          where fm.forum_id = p_forum and r.profile_id = (select auth.uid())
            and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id))) end;  -- GL-23
$function$
;

CREATE OR REPLACE FUNCTION private.can_view_report(p_report uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  mine uuid[];
begin
  select rep.id, rep.organisation_id, rep.workspace_id, rep.forum_id, rep.status, rep.created_by, rep.scope_type, rep.scope_entity_id,
    f.published_pack_visibility
    into r from public.reports rep left join public.forums f on f.id = rep.forum_id where rep.id = p_report;
  if r.id is null then return false; end if;
  if (r.workspace_id is null and r.organisation_id = any (private.my_org_ids('pmo')))
    or r.workspace_id = any (private.my_workspace_ids('pmo')) then return true; end if;
  if r.forum_id is not null and private.forum_role_of(r.forum_id) in ('chair', 'secretary') then return true; end if;
  if r.created_by = (select auth.uid()) and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id)) then return true; end if;  -- GL-23
  if r.status in ('draft', 'in_review', 'approved') then
    return private.can_edit_report(p_report);
  end if;
  -- published / withdrawn
  mine := private.my_org_ids();
  if r.forum_id is not null then
    if private.forum_role_of(r.forum_id) is not null then return true; end if;
    if r.published_pack_visibility = 'organisation' and r.organisation_id = any (mine) then return true; end if;
  end if;
  return exists (
    select 1 from public.entity_shares s
    where s.partner_organisation_id = any (mine)
      and ((s.entity_type = 'report' and s.entity_id = r.id)
        or (s.entity_type = 'forum' and s.entity_id = r.forum_id)
        or (s.entity_type = r.scope_type and s.entity_id = r.scope_entity_id)));
end;
$function$
;

CREATE OR REPLACE FUNCTION private.can_edit_report(p_report uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select r.status in ('draft', 'in_review') and (
      (r.workspace_id is null and r.organisation_id = any (private.my_org_ids('pmo')))
      or r.workspace_id = any (private.my_workspace_ids('pmo'))
      or (r.forum_id is not null and private.forum_role_of(r.forum_id) in ('chair', 'secretary'))
      or (r.status = 'draft' and r.created_by = (select auth.uid())
          and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.microsoft_signin_required and not private.org_access_ok(r.organisation_id))))  -- GL-23
    from public.reports r where r.id = p_report), false);
$function$
;

insert into supabase_migrations.schema_migrations (version, name)
values ('20261207170000', 'gl_23b_reports_and_cost');

commit;

-- After it commits, run this check. Expect 13 functions using the inline check, 4 report-access
-- functions that call org_access_ok, and the history row.
select 'functions with the inline check' as what, count(*)::text as result
  from pg_proc where pronamespace = 'private'::regnamespace and prosrc like '%ms.microsoft_signin_required%'
union all select 'report access functions', count(*)::text
  from pg_proc where pronamespace = 'private'::regnamespace
   and proname in ('forum_role_of', 'can_view_report', 'can_edit_report') and prosrc like '%org_access_ok%'
union all select 'history row', count(*)::text from supabase_migrations.schema_migrations where version = '20261207170000';
-- Expected: functions with the inline check 13, report access functions 3, history row 1.
