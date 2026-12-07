-- GL-24 and GL-28: per-organisation session rules and two-step verification, without Supabase Pro.
-- Applied by Claude after local tests (Chris approved applying GL-24 to GL-29 directly, 07/12/2026).
--
-- Builds on GL-23 (require Microsoft sign-in). One check, private.org_access_problem(org), now
-- answers for all of an organisation's access rules; the membership helpers, report access and the
-- read-only trigger call it only for organisations that have a rule on (access_rules).
--
-- Rules an admin can switch on (Settings › Members & invitations › Sign-in and sessions):
--   session_max_hours     sign in again after N hours (1–168). Checked against the real start of
--                         the sign-in session (auth.sessions.created_at for the JWT's session_id),
--                         which a token refresh doesn't move. A session that no longer exists (signed
--                         out, or deleted) fails it at once. Supabase Pro's time-box, done in RLS.
--   session_idle_minutes  sign out after N minutes without activity (5–1440). Enforced by the app in
--                         the browser only (the database can't see activity); stored here so every
--                         member's app uses the organisation's value.
--   two_step_required     password sign-ins need an authenticator-app code (JWT aal = 'aal2').
--                         Microsoft sign-ins are left to the customer's own MFA / Conditional Access.
-- Reasons (hints): microsoft_signin_required (GL-23), two_step_required, session_expired.
-- JWTs without session_id (GL-17b's system reads) are not user sessions and aren't checked.
-- Nothing is dropped; every function keeps its signature.

-- ---------------------------------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------------------------------
alter table public.organisation_join_settings
  add column session_max_hours integer,
  add column session_idle_minutes integer,
  add column two_step_required boolean not null default false,
  add column access_rules boolean generated always as
    (microsoft_signin_required or session_max_hours is not null or two_step_required) stored,
  add constraint organisation_join_settings_session_max_hours_check
    check (session_max_hours is null or session_max_hours between 1 and 168),
  add constraint organisation_join_settings_session_idle_minutes_check
    check (session_idle_minutes is null or session_idle_minutes between 5 and 1440);

-- ---------------------------------------------------------------------------------------------
-- 2. The check
-- ---------------------------------------------------------------------------------------------
-- When the caller's sign-in session started (null when it no longer exists).
create function private.session_started_at()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select s.created_at from auth.sessions s
  where s.id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid;
$$;
revoke execute on function private.session_started_at() from public, anon;
grant execute on function private.session_started_at() to authenticated, service_role;

-- Why this session can't open the organisation, or null when it can.
create function private.org_access_problem(p_org uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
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
$$;
revoke execute on function private.org_access_problem(uuid) from public, anon;
grant execute on function private.org_access_problem(uuid) to authenticated, service_role;

create or replace function private.org_access_ok(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.org_access_problem(p_org) is null;
$$;

create or replace function private.assert_org_session(p_org uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_problem text := private.org_access_problem(p_org);
begin
  if v_problem = 'microsoft_signin_required' then
    raise exception 'This organisation requires Microsoft sign-in. Sign out, then sign in with Microsoft.'
      using errcode = '42501', hint = v_problem;
  elsif v_problem = 'two_step_required' then
    raise exception 'This organisation requires two-step verification. Enter the code from your authenticator app to continue.'
      using errcode = '42501', hint = v_problem;
  elsif v_problem = 'session_expired' then
    raise exception 'Your sign-in for this organisation has expired. Sign in again to continue.'
      using errcode = '42501', hint = v_problem;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. The helpers, report access and the read-only trigger: their live definitions (GL-23b) with
--    the inline gate changed from microsoft_signin_required to access_rules.
-- ---------------------------------------------------------------------------------------------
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
          and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))))  -- GL-23
    from public.reports r where r.id = p_report), false);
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
  if r.created_by = (select auth.uid()) and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id)) then return true; end if;  -- GL-23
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

CREATE OR REPLACE FUNCTION private.current_resource_id(p_org uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select r.id from public.resources r
  where r.organisation_id = p_org and r.profile_id = (select auth.uid())
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id));  -- GL-23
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
                 where ms.organisation_id = v_org and ms.access_rules) then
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

CREATE OR REPLACE FUNCTION private.forum_role_of(p_forum uuid)
 RETURNS forum_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when exists (select 1 from public.forums f join public.resources r on r.id = f.chair_resource_id
                 where f.id = p_forum and r.profile_id = (select auth.uid())
                   and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))) then 'chair'::public.forum_role  -- GL-23
    else (select min(fm.role) from public.forum_members fm join public.resources r on r.id = fm.resource_id
          where fm.forum_id = p_forum and r.profile_id = (select auth.uid())
            and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id))) end;  -- GL-23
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
                   and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id)));  -- GL-23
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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = mine.organisation_id and ms.access_rules and not private.org_access_ok(mine.organisation_id));  -- GL-23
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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = m.organisation_id and ms.access_rules and not private.org_access_ok(m.organisation_id));  -- GL-23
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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = r.organisation_id and ms.access_rules and not private.org_access_ok(r.organisation_id));  -- GL-23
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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = x.organisation_id and ms.access_rules and not private.org_access_ok(x.organisation_id));  -- GL-23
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
    and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = m.organisation_id and ms.access_rules and not private.org_access_ok(m.organisation_id));  -- GL-23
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
      and not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = mine.organisation_id and ms.access_rules and not private.org_access_ok(mine.organisation_id))  -- GL-23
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
    when not not exists (select 1 from public.organisation_join_settings ms where ms.organisation_id = (select w.organisation_id from public.workspaces w where w.id = p_ws) and ms.access_rules and not private.org_access_ok((select w.organisation_id from public.workspaces w where w.id = p_ws)))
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

-- ---------------------------------------------------------------------------------------------
-- 4. What the app reads
-- ---------------------------------------------------------------------------------------------
-- Organisations the caller belongs to that this session can't open, and why.
create function public.my_access_blocks()
returns table (organisation_id uuid, organisation_name text, reason text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.name, private.org_access_problem(m.organisation_id)
  from public.organisation_members m
  join public.organisations o on o.id = m.organisation_id
  where m.profile_id = (select auth.uid())
    and private.org_access_problem(m.organisation_id) is not null
  order by o.name;
$$;
revoke execute on function public.my_access_blocks() from public, anon;
grant execute on function public.my_access_blocks() to authenticated;

-- The organisation's session rules for its members (the app's idle timer and expiry notice) and,
-- for admins, the two-step and Microsoft settings shown in Settings.
create function public.org_session_settings(p_organisation_id uuid)
returns table (session_max_hours integer, session_idle_minutes integer, two_step_required boolean,
               microsoft_signin_required boolean, session_started_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.session_max_hours, s.session_idle_minutes, coalesce(s.two_step_required, false),
         coalesce(s.microsoft_signin_required, false), private.session_started_at()
  from (select 1) one
  left join public.organisation_join_settings s on s.organisation_id = p_organisation_id
  where p_organisation_id = any (private.my_org_ids());
$$;
revoke execute on function public.org_session_settings(uuid) from public, anon;
grant execute on function public.org_session_settings(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. Admin RPCs
-- ---------------------------------------------------------------------------------------------
create function public.set_session_rules(p_organisation_id uuid, p_max_hours integer, p_idle_minutes integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_admin(p_organisation_id);
  if exists (select 1 from public.organisations o where o.id = p_organisation_id and o.is_demo) then
    raise exception 'The demo organisation can''t set session rules' using errcode = '42501';
  end if;
  if p_max_hours is not null and p_max_hours not between 1 and 168 then
    raise exception 'Choose between 1 and 168 hours.' using errcode = '22023', hint = 'session_max_hours_range';
  end if;
  if p_idle_minutes is not null and p_idle_minutes not between 5 and 1440 then
    raise exception 'Choose between 5 and 1,440 minutes.' using errcode = '22023', hint = 'session_idle_minutes_range';
  end if;
  insert into public.organisation_join_settings
    (organisation_id, session_max_hours, session_idle_minutes, updated_by, updated_at)
  values (p_organisation_id, p_max_hours, p_idle_minutes, (select auth.uid()), now())
  on conflict (organisation_id) do update
    set session_max_hours = excluded.session_max_hours,
        session_idle_minutes = excluded.session_idle_minutes,
        updated_by = excluded.updated_by, updated_at = now();
  perform private.write_audit(p_organisation_id, 'join_settings.changed', 'organisation_join_settings',
    p_organisation_id, jsonb_build_object('session_max_hours', p_max_hours, 'session_idle_minutes', p_idle_minutes));
end;
$$;
revoke execute on function public.set_session_rules(uuid, integer, integer) from public, anon;
grant execute on function public.set_session_rules(uuid, integer, integer) to authenticated;

create function public.set_two_step_required(p_organisation_id uuid, p_required boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_admin(p_organisation_id);
  if exists (select 1 from public.organisations o where o.id = p_organisation_id and o.is_demo) then
    raise exception 'The demo organisation can''t require two-step verification' using errcode = '42501';
  end if;
  -- Lock-out guard: the admin switching it on must already meet it.
  if p_required and not private.session_is_microsoft()
     and coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'Set up two-step verification for your own account and sign in with it (or sign in with Microsoft) before requiring it.'
      using errcode = 'P0001', hint = 'two_step_session_needed';
  end if;
  insert into public.organisation_join_settings (organisation_id, two_step_required, updated_by, updated_at)
  values (p_organisation_id, p_required, (select auth.uid()), now())
  on conflict (organisation_id) do update
    set two_step_required = excluded.two_step_required, updated_by = excluded.updated_by, updated_at = now();
  perform private.write_audit(p_organisation_id, 'join_settings.changed', 'organisation_join_settings',
    p_organisation_id, jsonb_build_object('two_step_required', p_required));
end;
$$;
revoke execute on function public.set_two_step_required(uuid, boolean) from public, anon;
grant execute on function public.set_two_step_required(uuid, boolean) to authenticated;
