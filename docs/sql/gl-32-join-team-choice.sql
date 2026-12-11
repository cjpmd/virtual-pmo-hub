-- GL-32 Choose a team when asking to join — PROPOSAL, not applied to production.
-- Migration: supabase/migrations/20261211110000_gl_32_join_team_choice.sql (identical body below).
-- Nothing in it is destructive: five new columns (four on organisation_join_requests, one on
-- organisation_join_settings, not null with default false), two foreign keys, new functions, three
-- new select policies, and seven functions replaced with the same signature: request_to_join (now
-- calls request_to_join_team), claim_join_request_notification (team names, team admins emailed),
-- and create_invites, resend_invite, revoke_invite and decide_join_request (2.1's bodies unchanged
-- except the permission check, which also lets team admins act, section 8). Before writing this,
-- those functions and find_joinable_organisations, add_member, assert_join_workspaces and
-- read_only_write_allowed were md5-identical on production and in the repo (11/12/2026).
--
-- Decisions (Chris, 11/12/2026: "University of Dundee is already on ORMO. How do you want to join?
-- 1. Join an existing team  2. Start a new team in University of Dundee  3. Set up a separate
-- organisation"):
--   D1 Someone who may ask to join (their confirmed email domain or Microsoft tenant is on the
--      organisation's join list, and join requests are on) can see the names and descriptions of
--      the organisation's active workspaces. Nothing else about them.
--   D2 They pick one existing workspace, or name a new one (2–80 characters, not the name of any
--      workspace in the organisation, any case, archived ones included). The old request_to_join
--      (no team) still works; the admin then picks workspaces as before.
--   D3 An admin always approves. A request for an existing workspace is approved with
--      decide_join_request as before (the dialog starts with that workspace ticked). A request for
--      a new workspace is approved with approve_join_request_new_workspace: the workspace is created
--      and the person becomes its admin (its "team admin"), with
--      the organisation role the admin picks (default viewer). The admin can rename the workspace,
--      add the person to other workspaces, or put them in an existing workspace instead.
--   D4 The workspace admin role uses a paid seat (as any admin); complimentary organisations
--      have no cap. Approving a new workspace is refused while the organisation is read-only.
--   D5 The admins' email names the workspace asked for (notify-join-request needs redeploying).
--   D6 The person is emailed when they're approved (new edge function notify-join-approved, called
--      by the admin's app after approving; claim_join_approval_notification lets an admin of that
--      organisation, or whoever approved it, claim it once, within a day). No email when declined.
--   D7 Team admins (Chris, 11/12/2026, "do B"): an organisation can switch on "Let team admins add
--      people" (organisation_join_settings.team_admins_add_people, off by default). Then a
--      workspace's admins can, for their own workspaces only: invite people by email as viewer,
--      contributor or manager, and resend or revoke what they sent; see, approve (same roles, into
--      their workspaces only) or decline requests that name their workspace, and are emailed about
--      them. Paid roles use the organisation's seats as before. Organisation admins keep every
--      right. Workspace admins could already add existing organisation members (1.6).
--
-- Tests (local Postgres): supabase/tests/join_team_choice.sql (43 checks), cross_tenant.sql (four
-- new cases, 0 leaks), read_only_mode.sql, demo_guest.sql, removed_member.sql, microsoft_signin.sql,
-- access_rules.sql, account_closure.sql, complimentary_plan.sql, people_without_login.sql,
-- project_sharing.sql, terms_acceptances.sql, organisation_purge.sql.

-- GL-32: choose a team when asking to join an organisation, team admins, and the approval email.
-- Proposal and decisions: docs/sql/gl-32-join-team-choice.sql. Additive only: five new columns,
-- two foreign keys, new functions, three new select policies, and seven functions replaced with the
-- same signature (request_to_join, claim_join_request_notification, create_invites, resend_invite,
-- revoke_invite, decide_join_request, and claim_join_approval_notification, which section 8 widens).
-- No drop, delete or truncate.
--
-- How it works:
--   * A person asking to join picks an existing workspace (workspace_id) or names a new one
--     (new_workspace_name), never both. Requests made without either still work (the admin picks
--     workspaces, as before).
--   * joinable_workspaces(org) lists an organisation's active workspaces to someone who may ask to
--     join it (the same test as find_joinable_organisations), so they can choose.
--   * Approving a request for an existing workspace uses decide_join_request as before (the
--     approve dialog starts with the requested workspace ticked).
--   * approve_join_request_new_workspace creates the workspace, adds the person to the organisation
--     with the role the admin chose and makes them the new workspace's admin, in one transaction.
--     That role uses a paid seat, so the seat trigger applies (complimentary organisations have no
--     cap). With section 8 switched on, they can then invite people to it and approve requests.

-- 1. Columns ----------------------------------------------------------------------------------------
alter table public.organisation_join_requests
  add column workspace_id uuid,
  add column new_workspace_name text,
  add column created_workspace_id uuid;

alter table public.organisation_join_requests
  add constraint organisation_join_requests_workspace_fk
    foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id)
    on delete set null (workspace_id),
  add constraint organisation_join_requests_created_workspace_fk
    foreign key (created_workspace_id, organisation_id) references public.workspaces (id, organisation_id)
    on delete set null (created_workspace_id),
  add constraint organisation_join_requests_team_check
    check (num_nonnulls(workspace_id, new_workspace_name) <= 1),
  add constraint organisation_join_requests_new_workspace_name_check
    check (new_workspace_name is null
           or (new_workspace_name = btrim(new_workspace_name) and length(new_workspace_name) between 2 and 80));

create index organisation_join_requests_workspace_idx
  on public.organisation_join_requests (workspace_id) where workspace_id is not null;
create index organisation_join_requests_created_workspace_idx
  on public.organisation_join_requests (created_workspace_id) where created_workspace_id is not null;

comment on column public.organisation_join_requests.workspace_id is
  'GL-32: the existing workspace the person asked to join (null = no preference, or a new workspace).';
comment on column public.organisation_join_requests.new_workspace_name is
  'GL-32: the name of a new workspace the person asked for (e.g. "Corporate PMO"); they become its admin when approved.';
comment on column public.organisation_join_requests.created_workspace_id is
  'GL-32: the workspace created when the request was approved with a new workspace.';

-- 2. Validating a new workspace name ----------------------------------------------------------------
-- Returns the trimmed name. Workspace names are unique per organisation; this also refuses a name
-- that differs only in case, so "corporate pmo" can't sit beside "Corporate PMO".
create function private.assert_new_workspace_name(p_org uuid, p_name text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
begin
  if v_name is null then
    raise exception 'Name the new workspace' using errcode = '22023', hint = 'workspace_name_required';
  end if;
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'Workspace names are 2 to 80 characters' using errcode = '22023', hint = 'workspace_name_length';
  end if;
  if exists (select 1 from public.workspaces w where w.organisation_id = p_org and lower(w.name) = lower(v_name)) then
    raise exception 'A workspace called "%" already exists', v_name
      using errcode = 'P0001', hint = 'workspace_name_taken';
  end if;
  return v_name;
end;
$$;
revoke execute on function private.assert_new_workspace_name(uuid, text) from public, anon, authenticated;

-- 3. Workspaces someone may ask to join ------------------------------------------------------------
create function public.joinable_workspaces(p_organisation_id uuid)
returns table (workspace_id uuid, name text, description text)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.name, w.description
  from public.workspaces w
  where w.organisation_id = p_organisation_id
    and w.archived_at is null
    and exists (select 1 from public.find_joinable_organisations() f
                where f.organisation_id = p_organisation_id)
  order by lower(w.name);
$$;
revoke execute on function public.joinable_workspaces(uuid) from public, anon;
grant execute on function public.joinable_workspaces(uuid) to authenticated;

-- 4. Asking to join, with a team ---------------------------------------------------------------------
-- The checks are request_to_join's (2.1), unchanged, plus the team.
create function public.request_to_join_team(p_organisation_id uuid, p_message text default null,
                                            p_workspace_id uuid default null,
                                            p_new_workspace_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_matched text;
  v_email text;
  v_name text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select f.matched_by into v_matched from public.find_joinable_organisations() f
  where f.organisation_id = p_organisation_id;
  if v_matched is null then
    raise exception 'You can''t request to join this organisation' using errcode = '42501';
  end if;
  if p_workspace_id is not null and nullif(btrim(coalesce(p_new_workspace_name, '')), '') is not null then
    raise exception 'Choose an existing workspace or a new one, not both' using errcode = '22023', hint = 'workspace_choice';
  end if;
  if p_workspace_id is not null and not exists (
    select 1 from public.workspaces w
    where w.id = p_workspace_id and w.organisation_id = p_organisation_id and w.archived_at is null
  ) then
    raise exception 'That workspace isn''t available' using errcode = '22023', hint = 'workspace_unavailable';
  end if;
  if nullif(btrim(coalesce(p_new_workspace_name, '')), '') is not null then
    v_name := private.assert_new_workspace_name(p_organisation_id, p_new_workspace_name);
  end if;
  if exists (select 1 from public.organisation_join_requests r
             where r.organisation_id = p_organisation_id and r.profile_id = v_uid and r.status = 'pending') then
    raise exception 'Your request is already waiting for an admin' using errcode = 'P0001', hint = 'join_request_pending';
  end if;
  if exists (select 1 from public.organisation_join_requests r
             where r.organisation_id = p_organisation_id and r.profile_id = v_uid and r.status = 'declined'
               and r.decided_at > now() - interval '7 days') then
    raise exception 'Your last request was declined. You can ask again 7 days after that.'
      using errcode = 'P0001', hint = 'join_request_cooldown';
  end if;
  if (select count(*) from public.organisation_join_requests r
      where r.profile_id = v_uid and r.created_at > now() - interval '1 day') >= 5 then
    raise exception 'You can send 5 join requests a day. Try again tomorrow.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;
  if length(p_message) > 500 then
    raise exception 'Keep the message under 500 characters' using errcode = '22023';
  end if;
  select e.email into v_email from private.auth_email() e;
  insert into public.organisation_join_requests
    (organisation_id, profile_id, email, matched_by, message, workspace_id, new_workspace_name)
  values (p_organisation_id, v_uid, v_email, v_matched, nullif(btrim(p_message), ''), p_workspace_id, v_name)
  returning id into v_id;
  perform private.write_audit(p_organisation_id, 'join_request.created', 'organisation_join_requests', v_id,
                              jsonb_strip_nulls(jsonb_build_object(
                                'email', v_email, 'matched_by', v_matched,
                                'workspace_id', p_workspace_id, 'new_workspace_name', v_name)));
  return v_id;
end;
$$;
revoke execute on function public.request_to_join_team(uuid, text, uuid, text) from public, anon;
grant execute on function public.request_to_join_team(uuid, text, uuid, text) to authenticated;

-- The 2.1 function keeps its signature and grants and now goes through the same code.
create or replace function public.request_to_join(p_organisation_id uuid, p_message text default null)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.request_to_join_team(p_organisation_id, p_message);
$$;

-- 5. Approving with a new workspace ----------------------------------------------------------------
-- Organisation admins only. p_workspace_name defaults to the name the person asked for; the admin
-- may change it. The person becomes the new workspace's admin (its team admin).
-- p_workspace_ids: other existing workspaces to add them to, with p_role (optional).
create function public.approve_join_request_new_workspace(p_request_id uuid,
                                                          p_role public.app_role default 'viewer',
                                                          p_workspace_name text default null,
                                                          p_workspace_ids uuid[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_req public.organisation_join_requests;
  v_name text;
  v_ws uuid;
  v_others uuid[] := coalesce(p_workspace_ids, '{}');
begin
  select * into v_req from public.organisation_join_requests r where r.id = p_request_id;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  perform private.assert_org_admin(v_req.organisation_id);
  perform private.lock_seats(v_req.organisation_id);
  select * into v_req from public.organisation_join_requests r where r.id = p_request_id for update;
  if v_req.status <> 'pending' then
    raise exception 'This request has already been dealt with' using errcode = 'P0001', hint = 'join_request_decided';
  end if;

  v_name := private.assert_new_workspace_name(v_req.organisation_id, coalesce(p_workspace_name, v_req.new_workspace_name));
  if cardinality(v_others) > 0 then
    perform private.assert_join_workspaces(v_req.organisation_id, v_others, 'pmo');
  end if;

  insert into public.workspaces (organisation_id, name, created_by)
  values (v_req.organisation_id, v_name, v_uid)
  returning id into v_ws;

  if not exists (select 1 from public.organisation_members m
                 where m.organisation_id = v_req.organisation_id and m.profile_id = v_req.profile_id) then
    perform private.add_member(v_req.organisation_id, v_req.profile_id, p_role, v_others, v_uid);
  else
    insert into public.workspace_members (workspace_id, organisation_id, profile_id, role, created_by)
    select w, v_req.organisation_id, v_req.profile_id, p_role, v_uid from unnest(v_others) w
    on conflict (workspace_id, profile_id) do nothing;
  end if;
  insert into public.workspace_members (workspace_id, organisation_id, profile_id, role, created_by)
  values (v_ws, v_req.organisation_id, v_req.profile_id, 'admin', v_uid)
  on conflict (workspace_id, profile_id) do update set role = excluded.role;

  update public.organisation_join_requests r
  set status = 'approved', decided_role = p_role, decided_by = v_uid, decided_at = now(),
      created_workspace_id = v_ws
  where r.id = p_request_id;
  update public.profiles p set last_organisation_id = v_req.organisation_id
  where p.id = v_req.profile_id and p.last_organisation_id is null;
  perform private.write_audit(v_req.organisation_id, 'join_request.approved', 'organisation_join_requests',
                              p_request_id, jsonb_build_object('email', v_req.email, 'role', p_role,
                                                               'created_workspace_id', v_ws,
                                                               'workspace_name', v_name));
  return v_ws;
end;
$$;
revoke execute on function public.approve_join_request_new_workspace(uuid, public.app_role, text, uuid[]) from public, anon;
grant execute on function public.approve_join_request_new_workspace(uuid, public.app_role, text, uuid[]) to authenticated;

-- 6. The admins' email names the team ----------------------------------------------------------------
-- Same signature; two more keys (workspace_name, new_workspace_name).
create or replace function public.claim_join_request_notification(p_request_id uuid, p_requester uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.organisation_join_requests;
begin
  update public.organisation_join_requests r set notified_at = now()
  where r.id = p_request_id and r.profile_id = p_requester and r.status = 'pending' and r.notified_at is null
  returning * into v_req;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'organisation_id', v_req.organisation_id,
    'organisation_name', (select o.name from public.organisations o where o.id = v_req.organisation_id),
    'requester_name', (select p.display_name from public.profiles p where p.id = v_req.profile_id),
    'requester_email', v_req.email,
    'matched_by', v_req.matched_by,
    'message', v_req.message,
    'workspace_name', (select w.name from public.workspaces w where w.id = v_req.workspace_id),
    'new_workspace_name', v_req.new_workspace_name,
    'admin_emails', coalesce((
      select jsonb_agg(u.email order by u.email)
      from public.organisation_members m join auth.users u on u.id = m.profile_id
      where m.organisation_id = v_req.organisation_id and m.role = 'admin' and u.email_confirmed_at is not null
    ), '[]'::jsonb));
end;
$$;

-- 7. Telling the person they've been approved -------------------------------------------------------
-- The admin's app calls the edge function notify-join-approved straight after approving; it claims
-- the one notification here (service role) and emails the person. Only an admin of the request's
-- organisation can claim it, only within a day of the approval, and only once.
alter table public.organisation_join_requests add column approval_notified_at timestamptz;
comment on column public.organisation_join_requests.approval_notified_at is
  'GL-32: when the person was emailed that their request was approved (notify-join-approved).';

create function public.claim_join_approval_notification(p_request_id uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.organisation_join_requests;
begin
  update public.organisation_join_requests r set approval_notified_at = now()
  where r.id = p_request_id and r.status = 'approved' and r.approval_notified_at is null
    and r.decided_at > now() - interval '1 day'
    and exists (select 1 from public.organisation_members m
                where m.organisation_id = r.organisation_id and m.profile_id = p_actor and m.role = 'admin')
  returning * into v_req;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'organisation_id', v_req.organisation_id,
    'organisation_name', (select o.name from public.organisations o where o.id = v_req.organisation_id),
    'requester_name', (select p.display_name from public.profiles p where p.id = v_req.profile_id),
    'requester_email', v_req.email,
    'email_bounced', private.email_bounced(v_req.email),
    'role', v_req.decided_role,
    'approved_by', (select p.display_name from public.profiles p where p.id = v_req.decided_by),
    'new_workspace_name', (select w.name from public.workspaces w where w.id = v_req.created_workspace_id),
    'workspace_names', coalesce((
      select jsonb_agg(w.name order by lower(w.name))
      from public.workspace_members wm join public.workspaces w on w.id = wm.workspace_id
      where wm.organisation_id = v_req.organisation_id and wm.profile_id = v_req.profile_id
    ), '[]'::jsonb));
end;
$$;
revoke execute on function public.claim_join_approval_notification(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_join_approval_notification(uuid, uuid) to service_role;

-- 8. Team admins ---------------------------------------------------------------------------------------
-- An organisation can let workspace ("team") admins bring people in themselves
-- (organisation_join_settings.team_admins_add_people, off by default; organisation admins switch it).
-- When it's on, a team admin can, for the workspaces they admin and nothing wider:
--   * invite people by email as viewer, contributor or manager (create_invites), and resend or
--     revoke the invitations they sent;
--   * see, approve (same roles) or decline requests to join that name one of their workspaces, and
--     is emailed about them with the organisation's admins.
-- Paid roles still use the organisation's seats, checked as before. Organisation admins keep every
-- right they had. The person who starts a new team (section 5) is now that workspace's admin.
alter table public.organisation_join_settings
  add column team_admins_add_people boolean not null default false;
comment on column public.organisation_join_settings.team_admins_add_people is
  'GL-32: workspace admins may invite people to their workspaces and approve requests to join them.';

-- Active workspaces the signed-in person admins directly (workspace role admin), when the
-- organisation lets team admins add people; empty otherwise.
create function private.my_team_admin_workspace_ids(p_org uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(wm.workspace_id), '{}')
  from public.workspace_members wm
  join public.workspaces w on w.id = wm.workspace_id and w.archived_at is null
  join public.organisation_members om on om.organisation_id = wm.organisation_id and om.profile_id = wm.profile_id
  where wm.organisation_id = p_org and wm.profile_id = (select auth.uid()) and wm.role = 'admin'
    and exists (select 1 from public.organisation_join_settings s
                where s.organisation_id = p_org and s.team_admins_add_people)
    and private.org_access_ok(p_org);
$$;
revoke execute on function private.my_team_admin_workspace_ids(uuid) from public, anon;
grant execute on function private.my_team_admin_workspace_ids(uuid) to authenticated;

-- Team admins act only on workspaces they admin, and only with roles up to manager.
create function private.assert_team_admin_for(p_org uuid, p_workspaces uuid[], p_role public.app_role)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mine uuid[] := private.my_team_admin_workspace_ids(p_org);
begin
  if cardinality(v_mine) = 0 then
    raise exception 'Only an organisation admin can do this' using errcode = '42501';
  end if;
  if cardinality(coalesce(p_workspaces, '{}')) = 0 or not (p_workspaces <@ v_mine) then
    raise exception 'Choose only workspaces you are an admin of' using errcode = '42501', hint = 'team_admin_workspace';
  end if;
  if p_role > 'manager' then
    raise exception 'Team admins can add people as viewer, contributor or manager' using errcode = '42501', hint = 'team_admin_role';
  end if;
end;
$$;
revoke execute on function private.assert_team_admin_for(uuid, uuid[], public.app_role) from public, anon, authenticated;

create function private.assert_can_invite(p_org uuid, p_invites jsonb, p_workspaces uuid[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  perform private.assert_org_session(p_org);
  if private.has_org_role(p_org, 'admin') then
    return;
  end if;
  -- Unknown roles are refused later by create_invites; here, the highest role asked for.
  select max(r::public.app_role) into v_role
  from (select value ->> 'role' as r from jsonb_array_elements(case when jsonb_typeof(p_invites) = 'array' then p_invites else '[]' end)) x
  where r in ('viewer', 'contributor', 'manager', 'pmo', 'admin');
  perform private.assert_team_admin_for(p_org, p_workspaces, coalesce(v_role, 'viewer')::public.app_role);
end;
$$;
revoke execute on function private.assert_can_invite(uuid, jsonb, uuid[]) from public, anon, authenticated;

-- Resend or revoke: organisation admins, or the team admin who sent it while they still admin every
-- workspace on it.
create function private.assert_can_manage_invite(p_inv public.organisation_invites)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_session(p_inv.organisation_id);
  if private.has_org_role(p_inv.organisation_id, 'admin') then
    return;
  end if;
  if p_inv.invited_by is distinct from (select auth.uid()) then
    raise exception 'Only an organisation admin can do this' using errcode = '42501';
  end if;
  perform private.assert_team_admin_for(p_inv.organisation_id,
    array(select w.workspace_id from public.organisation_invite_workspaces w where w.invite_id = p_inv.id),
    p_inv.role);
end;
$$;
revoke execute on function private.assert_can_manage_invite(public.organisation_invites) from public, anon, authenticated;

-- Decide: organisation admins, or a team admin of the workspace the request names (approving only
-- into workspaces they admin, as viewer, contributor or manager).
create function private.assert_can_decide_join_request(p_req public.organisation_join_requests, p_approve boolean,
                                                       p_role public.app_role, p_workspaces uuid[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_session(p_req.organisation_id);
  if private.has_org_role(p_req.organisation_id, 'admin') then
    return;
  end if;
  if p_req.workspace_id is null
     or not (p_req.workspace_id = any (private.my_team_admin_workspace_ids(p_req.organisation_id))) then
    raise exception 'Only an organisation admin can do this' using errcode = '42501';
  end if;
  if p_approve then
    perform private.assert_team_admin_for(p_req.organisation_id, p_workspaces, p_role);
  end if;
end;
$$;
revoke execute on function private.assert_can_decide_join_request(public.organisation_join_requests, boolean, public.app_role, uuid[])
  from public, anon, authenticated;

-- The four RPCs: the same code as 2.1 with the admin check above in place of assert_org_admin.
create or replace function public.create_invites(p_organisation_id uuid, p_invites jsonb, p_workspace_ids uuid[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_item jsonb;
  v_email text;
  v_role public.app_role;
  v_id uuid;
  v_seen text[] := '{}';
  v_out jsonb := '[]'::jsonb;
  v_new_paid integer := 0;
  v_used integer;
  v_limit integer;
begin
  perform private.assert_can_invite(p_organisation_id, p_invites, p_workspace_ids);  -- GL-32
  if exists (select 1 from public.organisations o where o.id = p_organisation_id and o.is_demo) then
    raise exception 'The demo organisation can''t send invitations' using errcode = '42501';
  end if;
  if jsonb_typeof(p_invites) is distinct from 'array' or jsonb_array_length(p_invites) not between 1 and 20 then
    raise exception 'Invite between 1 and 20 people at a time' using errcode = '22023';
  end if;

  perform private.lock_seats(p_organisation_id);
  v_used := private.seats_used(p_organisation_id);
  v_limit := private.seat_limit(p_organisation_id);
  if private.invite_emails_last_day(p_organisation_id) + jsonb_array_length(p_invites) > 50 then
    raise exception 'This organisation can send 50 invitations a day. Try again tomorrow.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  for v_item in select value from jsonb_array_elements(p_invites) loop
    v_email := lower(btrim(coalesce(v_item ->> 'email', '')));
    if coalesce(v_item ->> 'role', '') not in ('viewer', 'contributor', 'manager', 'pmo', 'admin') then
      raise exception 'Choose a role for %', v_email using errcode = '22023';
    end if;
    v_role := (v_item ->> 'role')::public.app_role;
    perform private.assert_join_workspaces(p_organisation_id, p_workspace_ids, v_role);

    if length(v_email) > 320 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      v_out := v_out || jsonb_build_object('email', v_email, 'outcome', 'invalid_email');
      continue;
    end if;
    if v_email = any (v_seen) then
      v_out := v_out || jsonb_build_object('email', v_email, 'outcome', 'duplicate');
      continue;
    end if;
    v_seen := v_seen || v_email;
    if exists (
      select 1 from public.organisation_members m join auth.users u on u.id = m.profile_id
      where m.organisation_id = p_organisation_id and lower(u.email) = v_email
    ) then
      v_out := v_out || jsonb_build_object('email', v_email, 'outcome', 'already_member');
      continue;
    end if;
    if exists (
      select 1 from public.organisation_invites i
      where i.organisation_id = p_organisation_id and i.email = v_email
        and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
    ) then
      v_out := v_out || jsonb_build_object('email', v_email, 'outcome', 'already_invited');
      continue;
    end if;
    -- An expired invitation for the same address is replaced.
    update public.organisation_invites i set revoked_at = now(), revoked_by = v_uid
    where i.organisation_id = p_organisation_id and i.email = v_email
      and i.accepted_at is null and i.revoked_at is null;

    insert into public.organisation_invites (organisation_id, email, role, invited_by)
    values (p_organisation_id, v_email, v_role, v_uid)
    returning id into v_id;
    insert into public.organisation_invite_workspaces (invite_id, organisation_id, workspace_id)
    select distinct v_id, p_organisation_id, w from unnest(coalesce(p_workspace_ids, '{}')) w;
    if v_role >= 'contributor' then
      v_new_paid := v_new_paid + 1;
    end if;
    perform private.write_audit(p_organisation_id, 'invite.created', 'organisation_invites', v_id,
                                jsonb_build_object('email', v_email, 'role', v_role,
                                                   'workspace_ids', to_jsonb(coalesce(p_workspace_ids, '{}'))));
    v_out := v_out || jsonb_build_object('email', v_email, 'outcome', 'created', 'invite_id', v_id);
  end loop;

  if v_new_paid > 0 and v_used + v_new_paid > v_limit then
    raise exception 'Not enough paid seats: % of % in use, and these invitations need % more.',
      v_used, v_limit, v_new_paid
      using errcode = 'P0001', hint = 'no_seats';
  end if;
  return v_out;
end;
$$;


create or replace function public.resend_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.organisation_invites;
begin
  select * into v_inv from public.organisation_invites i where i.id = p_invite_id;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  perform private.assert_can_manage_invite(v_inv);  -- GL-32
  perform private.lock_seats(v_inv.organisation_id);
  select * into v_inv from public.organisation_invites i where i.id = p_invite_id for update;
  if v_inv.accepted_at is not null then
    raise exception 'This invitation has already been accepted' using errcode = 'P0001', hint = 'invite_used';
  end if;
  if v_inv.revoked_at is not null then
    raise exception 'This invitation was revoked' using errcode = 'P0001', hint = 'invite_revoked';
  end if;
  if private.invite_emails_last_day(v_inv.organisation_id) >= 50 then
    raise exception 'This organisation can send 50 invitations a day. Try again tomorrow.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;
  if (select count(*) from public.audit_log a
      where a.organisation_id = v_inv.organisation_id and a.entity_table = 'organisation_invites'
        and a.entity_id = p_invite_id and a.action = 'invite.sent'
        and a.created_at > now() - interval '1 day') >= 3 then
    raise exception 'This invitation has been emailed 3 times today. Try again tomorrow.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;
  -- An expired paid invitation isn't holding a seat; renewing it takes one again.
  if v_inv.expires_at <= now() and v_inv.role >= 'contributor' then
    perform private.assert_seats_for(v_inv.organisation_id, 1);
  end if;
  update public.organisation_invites i
  set expires_at = now() + interval '7 days', token_hash = null
  where i.id = p_invite_id;
end;
$$;


create or replace function public.revoke_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.organisation_invites;
begin
  select * into v_inv from public.organisation_invites i where i.id = p_invite_id;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  perform private.assert_can_manage_invite(v_inv);  -- GL-32
  update public.organisation_invites i set revoked_at = now(), revoked_by = (select auth.uid())
  where i.id = p_invite_id and i.accepted_at is null and i.revoked_at is null;
  if not found then
    raise exception 'This invitation is no longer pending' using errcode = 'P0001', hint = 'invite_not_pending';
  end if;
  perform private.write_audit(v_inv.organisation_id, 'invite.revoked', 'organisation_invites', p_invite_id,
                              jsonb_build_object('email', v_inv.email, 'role', v_inv.role));
end;
$$;


create or replace function public.decide_join_request(p_request_id uuid, p_approve boolean,
                                           p_role public.app_role default 'viewer',
                                           p_workspace_ids uuid[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_req public.organisation_join_requests;
begin
  select * into v_req from public.organisation_join_requests r where r.id = p_request_id;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  perform private.assert_can_decide_join_request(v_req, p_approve, p_role, p_workspace_ids);  -- GL-32
  perform private.lock_seats(v_req.organisation_id);
  select * into v_req from public.organisation_join_requests r where r.id = p_request_id for update;
  if v_req.status <> 'pending' then
    raise exception 'This request has already been dealt with' using errcode = 'P0001', hint = 'join_request_decided';
  end if;

  if not p_approve then
    update public.organisation_join_requests r
    set status = 'declined', decided_by = v_uid, decided_at = now()
    where r.id = p_request_id;
    perform private.write_audit(v_req.organisation_id, 'join_request.declined', 'organisation_join_requests',
                                p_request_id, jsonb_build_object('email', v_req.email));
    return;
  end if;

  perform private.assert_join_workspaces(v_req.organisation_id, p_workspace_ids, p_role);
  if not exists (select 1 from public.organisation_members m
                 where m.organisation_id = v_req.organisation_id and m.profile_id = v_req.profile_id) then
    perform private.add_member(v_req.organisation_id, v_req.profile_id, p_role, p_workspace_ids, v_uid);
  end if;
  update public.organisation_join_requests r
  set status = 'approved', decided_role = p_role, decided_by = v_uid, decided_at = now()
  where r.id = p_request_id;
  update public.profiles p set last_organisation_id = v_req.organisation_id
  where p.id = v_req.profile_id and p.last_organisation_id is null;
  perform private.write_audit(v_req.organisation_id, 'join_request.approved', 'organisation_join_requests',
                              p_request_id, jsonb_build_object('email', v_req.email, 'role', p_role));
end;
$$;


-- Switching it on and off (organisation admins).
create function public.set_team_admins_add_people(p_organisation_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_org_admin(p_organisation_id);
  insert into public.organisation_join_settings (organisation_id, team_admins_add_people, updated_by, updated_at)
  values (p_organisation_id, p_enabled, (select auth.uid()), now())
  on conflict (organisation_id) do update
    set team_admins_add_people = excluded.team_admins_add_people, updated_by = excluded.updated_by, updated_at = now();
  perform private.write_audit(p_organisation_id, 'join_settings.changed', 'organisation_join_settings',
                              p_organisation_id, jsonb_build_object('team_admins_add_people', p_enabled));
end;
$$;
revoke execute on function public.set_team_admins_add_people(uuid, boolean) from public, anon;
grant execute on function public.set_team_admins_add_people(uuid, boolean) to authenticated;

-- Which workspaces the signed-in person can add people to as a team admin (empty when they can't).
create function public.my_team_admin_workspaces(p_organisation_id uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select private.my_team_admin_workspace_ids(p_organisation_id);
$$;
revoke execute on function public.my_team_admin_workspaces(uuid) from public, anon;
grant execute on function public.my_team_admin_workspaces(uuid) to authenticated;

-- Team admins read the invitations they sent and the requests that name their workspaces.
create policy organisation_invites_select_own on public.organisation_invites for select to authenticated
  using (invited_by = (select auth.uid()) and organisation_id = any ((select private.my_org_ids())::uuid[]));
create policy organisation_invite_workspaces_select_own on public.organisation_invite_workspaces for select to authenticated
  using (invite_id in (select i.id from public.organisation_invites i where i.invited_by = (select auth.uid())));
create policy organisation_join_requests_select_team on public.organisation_join_requests for select to authenticated
  using (workspace_id = any (private.my_team_admin_workspace_ids(organisation_id)));

-- Team admins of the requested workspace are emailed too (same signature as section 6).
create or replace function public.claim_join_request_notification(p_request_id uuid, p_requester uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.organisation_join_requests;
begin
  update public.organisation_join_requests r set notified_at = now()
  where r.id = p_request_id and r.profile_id = p_requester and r.status = 'pending' and r.notified_at is null
  returning * into v_req;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'organisation_id', v_req.organisation_id,
    'organisation_name', (select o.name from public.organisations o where o.id = v_req.organisation_id),
    'requester_name', (select p.display_name from public.profiles p where p.id = v_req.profile_id),
    'requester_email', v_req.email,
    'matched_by', v_req.matched_by,
    'message', v_req.message,
    'workspace_name', (select w.name from public.workspaces w where w.id = v_req.workspace_id),
    'new_workspace_name', v_req.new_workspace_name,
    'admin_emails', coalesce((
      select jsonb_agg(distinct u.email)
      from auth.users u
      where u.email_confirmed_at is not null
        and (u.id in (select m.profile_id from public.organisation_members m
                      where m.organisation_id = v_req.organisation_id and m.role = 'admin')
             or (v_req.workspace_id is not null
                 and exists (select 1 from public.organisation_join_settings s
                             where s.organisation_id = v_req.organisation_id and s.team_admins_add_people)
                 and u.id in (select wm.profile_id from public.workspace_members wm
                              join public.organisation_members om
                                on om.organisation_id = wm.organisation_id and om.profile_id = wm.profile_id
                              where wm.workspace_id = v_req.workspace_id and wm.role = 'admin')))
    ), '[]'::jsonb));
end;
$$;

-- The approval email can be claimed by whoever approved it (an organisation admin or a team admin).
create or replace function public.claim_join_approval_notification(p_request_id uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.organisation_join_requests;
begin
  update public.organisation_join_requests r set approval_notified_at = now()
  where r.id = p_request_id and r.status = 'approved' and r.approval_notified_at is null
    and r.decided_at > now() - interval '1 day'
    and (r.decided_by = p_actor
         or exists (select 1 from public.organisation_members m
                    where m.organisation_id = r.organisation_id and m.profile_id = p_actor and m.role = 'admin'))
  returning * into v_req;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'organisation_id', v_req.organisation_id,
    'organisation_name', (select o.name from public.organisations o where o.id = v_req.organisation_id),
    'requester_name', (select p.display_name from public.profiles p where p.id = v_req.profile_id),
    'requester_email', v_req.email,
    'email_bounced', private.email_bounced(v_req.email),
    'role', v_req.decided_role,
    'approved_by', (select p.display_name from public.profiles p where p.id = v_req.decided_by),
    'new_workspace_name', (select w.name from public.workspaces w where w.id = v_req.created_workspace_id),
    'workspace_names', coalesce((
      select jsonb_agg(w.name order by lower(w.name))
      from public.workspace_members wm join public.workspaces w on w.id = wm.workspace_id
      where wm.organisation_id = v_req.organisation_id and wm.profile_id = v_req.profile_id
    ), '[]'::jsonb));
end;
$$;
