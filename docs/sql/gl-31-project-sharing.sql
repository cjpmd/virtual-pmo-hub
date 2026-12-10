-- GL-31 Project sharing in the organisation — PROPOSAL, not applied to production.
-- Migration: supabase/migrations/20261210110000_gl_31_project_sharing.sql (identical body below).
-- Apply GL-30 first (20261210100000), then this. Nothing in it is destructive: one new table, new
-- functions and policies, and two helpers replaced with the same signature plus one branch each
-- (private.my_editable_project_ids, private.can_edit_project).
--
-- Decisions (Chris, 10/12/2026: "sharing only within the same organisation ... work on all of this
-- as you recommend"):
--   D1 Share with a member or a whole workspace of the same organisation (workspace shares include
--      people who join it later). Cross-organisation sharing stays with entity_shares (paused, GL-10).
--   D2 Access View or Contribute. Contribute = the project's tasks, milestones, RAID, status reports,
--      financials, decisions, team and bookings (every table whose write policy uses
--      my_editable_project_ids), as a contributor in the home workspace may; never the project
--      record, deleting the project or its main records (managers only), or re-sharing.
--   D3 Contribute needs a paid role (contributor and above) in the organisation, and for a workspace
--      share contributor and above in that workspace; viewers get view only. No seat change.
--   D4 Who shares: managers, PMO and admins of the home workspace, and the project's own manager.
--      The grantee can leave a personal share.
--   D5 Shared projects stay out of the receiving person's Projects board and totals ("Shared with me"
--      section instead). Portfolios and programmes don't change: the grantee can't see the home
--      workspace's portfolio or programme rows.
--   D6 Not shared in v1: business cases, benefits / capabilities links, collections, roadmaps,
--      efficiency schemes, partner contributions, Planner sync rows.
--
-- Cost: private.my_shared_project_ids() is called once per statement by 54 read policies. With no
-- share reaching the caller it returns after one indexed lookup: 0.018 ms a call (local Postgres;
-- my_workspace_ids is about 0.3 ms by the same measure). With a share it costs about 0.4 ms.
--
-- Tests (local Postgres): supabase/tests/project_sharing.sql (54 checks), cross_tenant.sql (six new
-- cases, a fixture row, 0 leaks), organisation_purge.sql, read_only_mode.sql, removed_member.sql,
-- microsoft_signin.sql, access_rules.sql, account_closure.sql, demo_guest.sql, sprints.sql,
-- collections.sql, people_without_login.sql, reports_phase1-5.

-- GL-31: share a project with people or another workspace in the same organisation.
-- Proposal and decisions: docs/sql/gl-31-project-sharing.sql. Additive only: one new table, new
-- functions and policies; two helpers (my_editable_project_ids, can_edit_project) are replaced with
-- the same signature and one more branch each. No drop, delete or truncate.
--
-- How access works:
--   * public.project_shares: one row per project and grantee, where the grantee is either a member of
--     the organisation (profile_id) or another workspace in it (target_workspace_id, so whoever joins
--     that workspace later gets access). Access is 'view' or 'contribute'.
--   * View: every project table a project page shows gets a second, permissive SELECT policy
--     "<table>_select_shared" on project_id = any(private.my_shared_project_ids()). The existing
--     workspace policies are untouched, so nothing changes for anyone without a share.
--   * Contribute: private.my_editable_project_ids() (used by the write policies of 42 project tables)
--     and private.can_edit_project() (RPCs, project_permissions) also return projects shared with the
--     caller for contribution, when the caller holds a paid role (contributor and above) in the
--     organisation, the project isn't archived and its home workspace isn't archived. Contributing
--     is what a contributor in the home workspace may do: never editing the project record itself,
--     deleting the project or its main records (tasks, RAID, milestones, reports need a manager), or
--     re-sharing. Small child rows a contributor may remove (checklist items, links, assignees) stay so.
--   * Sharing, changing and revoking go only through definer RPCs: the home workspace's managers,
--     PMO and admins, and the project's own manager (if they can edit it). The grantee can remove a
--     share made to them personally.
--   * Not shared in v1 (stay with the home workspace): business cases, benefits and capabilities links,
--     collections, roadmaps, efficiency schemes, partner programme contributions and Planner sync rows.
--   * Same organisation only: composite foreign keys tie the grantee to the project's organisation.
--     Cross-organisation sharing remains entity_shares (paused, GL-10).

-- 1. The table ------------------------------------------------------------------------------------
create table public.project_shares (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  profile_id uuid,
  target_workspace_id uuid,
  access text not null default 'view' check (access in ('view', 'contribute')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (organisation_id, profile_id) references public.organisation_members (organisation_id, profile_id) on delete cascade,
  foreign key (target_workspace_id, organisation_id) references public.workspaces (id, organisation_id) on delete cascade,
  check (num_nonnulls(profile_id, target_workspace_id) = 1),
  check (target_workspace_id is distinct from workspace_id),
  unique (project_id, profile_id),
  unique (project_id, target_workspace_id)
);
comment on table public.project_shares is
  'GL-31: a project shared with a member or another workspace of the same organisation (view or contribute). Written only by share_project / set_project_share_access / revoke_project_share.';
create index project_shares_profile_idx on public.project_shares (profile_id, organisation_id) where profile_id is not null;
create index project_shares_target_workspace_idx on public.project_shares (target_workspace_id) where target_workspace_id is not null;
create index project_shares_workspace_idx on public.project_shares (workspace_id, organisation_id);
create index project_shares_created_by_idx on public.project_shares (created_by);

create trigger project_shares_00_tenant_guard before insert or update on public.project_shares
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger project_shares_updated_at before update on public.project_shares
  for each row execute function private.set_updated_at();
create trigger project_shares_audit after insert or update or delete on public.project_shares
  for each row execute function private.audit_row_change();
create trigger zz_org_read_only before insert or update or delete on public.project_shares
  for each row execute function private.enforce_org_writable();

alter table public.project_shares enable row level security;
revoke all on public.project_shares from anon, authenticated;
grant select on public.project_shares to authenticated;
-- Members of the home workspace, the person it's shared with, and members of the workspace it's
-- shared with see the share. Writes go through the RPCs below.
create policy project_shares_select on public.project_shares for select to authenticated
  using (
    workspace_id = any ((select private.my_workspace_ids())::uuid[])
    or (profile_id = (select auth.uid()) and organisation_id = any ((select private.my_org_ids())::uuid[]))
    or target_workspace_id = any ((select private.my_workspace_ids())::uuid[])
  );

-- 2. Which projects are shared with me ------------------------------------------------------------
-- 'view': every share to me or to a workspace I belong to. 'contribute': contribute shares, when I
-- hold a paid role in the organisation (and, for a workspace share, contributor or above in that
-- workspace), the project isn't archived and its home workspace isn't archived.
create function private.my_shared_project_ids(min_access text default 'view')
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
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
      and not exists (select 1 from public.organisation_join_settings ms
                      where ms.organisation_id = s.organisation_id and ms.access_rules
                        and not private.org_access_ok(s.organisation_id)));  -- GL-23 / GL-24
end;
$$;
revoke execute on function private.my_shared_project_ids(text) from public, anon;
grant execute on function private.my_shared_project_ids(text) to authenticated, service_role;

-- 3. Contribute shares count as editable ---------------------------------------------------------
-- Same as before (hierarchy / 1_6_workspaces), plus the contribute shares.
create or replace function private.my_editable_project_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct x.id), '{}')
  from (
    select p.id
    from public.projects p
    where p.archived_at is null
      and p.workspace_id = any (private.my_workspace_ids('contributor'))
    union all
    select unnest(private.my_shared_project_ids('contribute'))  -- GL-31
  ) x;
$$;

create or replace function private.can_edit_project(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select private.has_workspace_role(p.workspace_id, 'contributor')
           or p.id = any (private.my_shared_project_ids('contribute'))  -- GL-31
    from public.projects p where p.id = p_project and p.archived_at is null
  ), false);
$$;

-- 4. Who may share --------------------------------------------------------------------------------
-- Managers, PMO and admins of the home workspace, and the project's own manager while they can edit
-- it there. Never through a share.
create function private.can_share_project(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select private.has_workspace_role(p.workspace_id, 'manager')
        or (private.has_workspace_role(p.workspace_id, 'contributor')
            and exists (select 1 from public.resources r
                        where r.id = p.manager_id and r.profile_id = (select auth.uid())))
    from public.projects p where p.id = p_project and p.archived_at is null
  ), false);
$$;
revoke execute on function private.can_share_project(uuid) from public, anon;
grant execute on function private.can_share_project(uuid) to authenticated, service_role;

-- A person's display name in an organisation: their resource name, else their profile name.
create function private.member_name(p_org uuid, p_profile uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select r.name from public.resources r where r.organisation_id = p_org and r.profile_id = p_profile),
    (select nullif(p.display_name, '') from public.profiles p where p.id = p_profile),
    'Someone');
$$;
revoke execute on function private.member_name(uuid, uuid) from public, anon, authenticated;

-- Checks a person may be given a share: a real member, not the caller, without home access already,
-- and (for contribute) holding a paid role.
create function private.check_share_person(p_project uuid, p_profile uuid, p_access text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.projects;
  v_role public.app_role;
begin
  select * into p from public.projects where id = p_project;
  select om.role into v_role from public.organisation_members om
  where om.organisation_id = p.organisation_id and om.profile_id = p_profile;
  if v_role is null or exists (select 1 from auth.users u where u.id = p_profile and u.is_anonymous) then
    raise exception 'That person isn''t a member of this organisation.' using errcode = '22023', hint = 'not_a_member';
  end if;
  if p_profile = (select auth.uid()) then
    raise exception 'You can''t share a project with yourself.' using errcode = '22023', hint = 'share_self';
  end if;
  if v_role >= 'pmo' or exists (select 1 from public.workspace_members wm
                                where wm.workspace_id = p.workspace_id and wm.profile_id = p_profile) then
    raise exception '% can already see this project in its workspace.', private.member_name(p.organisation_id, p_profile)
      using errcode = '22023', hint = 'share_has_access';
  end if;
  if p_access = 'contribute' and v_role < 'contributor' then
    raise exception '% is a viewer, so they can only view. Give them a paid role in Settings › Members to let them contribute.',
      private.member_name(p.organisation_id, p_profile)
      using errcode = '22023', hint = 'share_needs_paid_role';
  end if;
end;
$$;
revoke execute on function private.check_share_person(uuid, uuid, text) from public, anon, authenticated;

-- 5. Share, change, revoke ------------------------------------------------------------------------
create function public.share_project(p_project uuid, p_profile uuid default null, p_workspace uuid default null,
                                     p_access text default 'view')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.projects;
  w public.workspaces;
  v_id uuid;
begin
  if not private.can_share_project(p_project) then
    raise exception 'Only the project''s manager, and managers, PMO and admins of its workspace, can share it.'
      using errcode = '42501';
  end if;
  if num_nonnulls(p_profile, p_workspace) <> 1 then
    raise exception 'Share with one person or one workspace.' using errcode = '22023';
  end if;
  if p_access is null or p_access not in ('view', 'contribute') then
    raise exception 'Access is view or contribute.' using errcode = '22023';
  end if;
  select * into p from public.projects where id = p_project;
  if p_profile is not null then
    perform private.check_share_person(p_project, p_profile, p_access);
    insert into public.project_shares (project_id, profile_id, access) values (p_project, p_profile, p_access)
    on conflict (project_id, profile_id) do update set access = excluded.access
    returning id into v_id;
  else
    select * into w from public.workspaces where id = p_workspace and organisation_id = p.organisation_id;
    if w.id is null then
      raise exception 'That workspace isn''t in this organisation.' using errcode = '22023', hint = 'not_a_workspace';
    elsif w.id = p.workspace_id then
      raise exception 'The project is already in that workspace.' using errcode = '22023', hint = 'share_home_workspace';
    elsif w.archived_at is not null then
      raise exception '% is archived.', w.name using errcode = '22023', hint = 'share_workspace_archived';
    end if;
    insert into public.project_shares (project_id, target_workspace_id, access) values (p_project, p_workspace, p_access)
    on conflict (project_id, target_workspace_id) do update set access = excluded.access
    returning id into v_id;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.share_project(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.share_project(uuid, uuid, uuid, text) to authenticated;

create function public.set_project_share_access(p_share uuid, p_access text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.project_shares;
begin
  select * into s from public.project_shares where id = p_share;
  if s.id is null or not private.can_share_project(s.project_id) then
    raise exception 'Only the project''s manager, and managers, PMO and admins of its workspace, can change sharing.'
      using errcode = '42501';
  end if;
  if p_access is null or p_access not in ('view', 'contribute') then
    raise exception 'Access is view or contribute.' using errcode = '22023';
  end if;
  if s.profile_id is not null and p_access = 'contribute' then
    perform private.check_share_person(s.project_id, s.profile_id, p_access);
  end if;
  update public.project_shares set access = p_access where id = p_share;
end;
$$;
revoke execute on function public.set_project_share_access(uuid, text) from public, anon;
grant execute on function public.set_project_share_access(uuid, text) to authenticated;

-- The sharer, or the person it was shared with (to leave it).
create function public.revoke_project_share(p_share uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.project_shares;
begin
  select * into s from public.project_shares where id = p_share;
  -- coalesce: a workspace share has no profile_id, and a null here must refuse, not slip through.
  if s.id is null
     or not coalesce(private.can_share_project(s.project_id)
                     or (s.profile_id is not distinct from (select auth.uid()) and s.profile_id is not null
                         and private.is_org_member(s.organisation_id)), false) then
    raise exception 'Only the project''s manager, and managers, PMO and admins of its workspace, can stop sharing it.'
      using errcode = '42501';
  end if;
  delete from public.project_shares where id = p_share;
end;
$$;
revoke execute on function public.revoke_project_share(uuid) from public, anon;
grant execute on function public.revoke_project_share(uuid) to authenticated;

-- 6. Reads for the screens ------------------------------------------------------------------------
-- The project page: how I see it ('member', 'contribute', 'view'), whether I can share it, its home
-- workspace's name, and (for home members and sharers) who it's shared with. Null when I can't see it.
create function public.project_sharing(p_project uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.projects;
  v_access text;
  v_can_share boolean;
  v_shares jsonb := '[]'::jsonb;
begin
  select * into p from public.projects where id = p_project;
  if p.id is null then return null; end if;
  v_access := case
    when p.workspace_id = any (private.my_workspace_ids()) then 'member'
    when p.id = any (private.my_shared_project_ids('contribute')) then 'contribute'
    when p.id = any (private.my_shared_project_ids()) then 'view'
  end;
  if v_access is null then return null; end if;
  v_can_share := private.can_share_project(p_project);
  if v_access = 'member' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', s.id,
             'kind', case when s.profile_id is not null then 'person' else 'workspace' end,
             'profile_id', s.profile_id,
             'workspace_id', s.target_workspace_id,
             'name', case when s.profile_id is not null then private.member_name(s.organisation_id, s.profile_id) else w.name end,
             'access', s.access,
             'paid_role', case when s.profile_id is not null then om.role >= 'contributor' end,
             'shared_by', private.member_name(s.organisation_id, s.created_by),
             'shared_at', s.created_at,
             'updated_at', s.updated_at)
           order by (s.profile_id is null), lower(coalesce(w.name, private.member_name(s.organisation_id, s.profile_id)))), '[]'::jsonb)
    into v_shares
    from public.project_shares s
    left join public.workspaces w on w.id = s.target_workspace_id
    left join public.organisation_members om on om.organisation_id = s.organisation_id and om.profile_id = s.profile_id
    where s.project_id = p_project;
  end if;
  return jsonb_build_object(
    'access', v_access,
    'can_share', v_can_share,
    'home_workspace_id', p.workspace_id,
    'home_workspace_name', (select w.name from public.workspaces w where w.id = p.workspace_id),
    'my_share_id', (select s.id from public.project_shares s where s.project_id = p_project and s.profile_id = (select auth.uid())),
    'shares', v_shares);
end;
$$;
revoke execute on function public.project_sharing(uuid) from public, anon;
grant execute on function public.project_sharing(uuid) to authenticated;

-- The Share dialog's choices: the organisation's members (not guests, not me) and its other active
-- workspaces. Only for someone who can share the project.
create function public.project_share_targets(p_project uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.projects;
begin
  if not private.can_share_project(p_project) then
    raise exception 'Only the project''s manager, and managers, PMO and admins of its workspace, can share it.'
      using errcode = '42501';
  end if;
  select * into p from public.projects where id = p_project;
  return jsonb_build_object(
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'profile_id', om.profile_id,
               'name', private.member_name(om.organisation_id, om.profile_id),
               'job_title', (select r.job_title from public.resources r where r.organisation_id = om.organisation_id and r.profile_id = om.profile_id),
               'paid_role', om.role >= 'contributor',
               'has_access', om.role >= 'pmo' or exists (select 1 from public.workspace_members wm
                                                        where wm.workspace_id = p.workspace_id and wm.profile_id = om.profile_id))
             order by lower(private.member_name(om.organisation_id, om.profile_id))), '[]'::jsonb)
      from public.organisation_members om
      where om.organisation_id = p.organisation_id and om.profile_id <> (select auth.uid())
        and not exists (select 1 from auth.users u where u.id = om.profile_id and u.is_anonymous)),
    'workspaces', (
      select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name) order by lower(w.name)), '[]'::jsonb)
      from public.workspaces w
      where w.organisation_id = p.organisation_id and w.id <> p.workspace_id and w.archived_at is null));
end;
$$;
revoke execute on function public.project_share_targets(uuid) from public, anon;
grant execute on function public.project_share_targets(uuid) to authenticated;

-- Projects page › Shared with me: projects I see only through a share (not my own workspaces').
create function public.projects_shared_with_me(p_org uuid)
returns table (project_id uuid, code text, name text, state text, home_workspace_id uuid,
               home_workspace_name text, access text, overall text, shared_by text, shared_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (select private.my_shared_project_ids() as v, private.my_shared_project_ids('contribute') as c,
                       private.my_workspace_ids() as ws)
  select p.id, p.code, p.name, p.state::text, p.workspace_id, w.name,
         case when p.id = any (mine.c) then 'contribute' else 'view' end,
         h.overall::text,
         private.member_name(p.organisation_id, last_share.created_by),
         last_share.created_at
  from mine
  join public.projects p on p.id = any (mine.v)
  join public.workspaces w on w.id = p.workspace_id
  left join public.project_health_current h on h.project_id = p.id
  cross join lateral (
    select s.created_by, s.created_at from public.project_shares s
    where s.project_id = p.id
      and (s.profile_id = (select auth.uid()) or s.target_workspace_id = any (mine.ws))
    order by s.created_at desc limit 1) last_share
  where p.organisation_id = p_org and p.archived_at is null and not (p.workspace_id = any (mine.ws))
  order by lower(p.name);
$$;
revoke execute on function public.projects_shared_with_me(uuid) from public, anon;
grant execute on function public.projects_shared_with_me(uuid) to authenticated;

-- 7. Read access through a share -----------------------------------------------------------------
create policy projects_select_shared on public.projects for select to authenticated
  using (id = any ((select private.my_shared_project_ids())::uuid[]));
-- Approval steps belong to a gate, which carries the project.
create policy approval_steps_select_shared on public.approval_steps for select to authenticated
  using (gate_id in (select g.id from public.approval_gates g
                     where g.project_id = any ((select private.my_shared_project_ids())::uuid[])));
-- Every project table a project page shows (generated list; 54 tables).
create policy approval_gates_select_shared on public.approval_gates for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy assumptions_select_shared on public.assumptions for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy budget_baselines_select_shared on public.budget_baselines for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy change_requests_select_shared on public.change_requests for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy clinical_safety_documents_select_shared on public.clinical_safety_documents for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy cost_lines_select_shared on public.cost_lines for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_actions_select_shared on public.decision_actions for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_benefits_select_shared on public.decision_benefits for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_change_requests_select_shared on public.decision_change_requests for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_dependencies_select_shared on public.decision_dependencies for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_events_select_shared on public.decision_events for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_issues_select_shared on public.decision_issues for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_milestones_select_shared on public.decision_milestones for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_options_select_shared on public.decision_options for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decision_risks_select_shared on public.decision_risks for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy decisions_select_shared on public.decisions for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy divergence_justifications_select_shared on public.divergence_justifications for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy documents_select_shared on public.documents for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy financial_forecast_history_select_shared on public.financial_forecast_history for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy financial_values_select_shared on public.financial_values for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy gate_checklist_ticks_select_shared on public.gate_checklist_ticks for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy hazard_controls_select_shared on public.hazard_controls for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy hazard_history_select_shared on public.hazard_history for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy hazards_select_shared on public.hazards for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy health_snapshots_select_shared on public.health_snapshots for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy impact_assessments_select_shared on public.impact_assessments for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy improvement_actions_select_shared on public.improvement_actions for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy issues_select_shared on public.issues for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy lesson_project_types_select_shared on public.lesson_project_types for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy lessons_select_shared on public.lessons for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy milestone_forecast_history_select_shared on public.milestone_forecast_history for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy milestones_select_shared on public.milestones for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy phase_lessons_review_attendees_select_shared on public.phase_lessons_review_attendees for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy phase_lessons_reviews_select_shared on public.phase_lessons_reviews for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy project_buckets_select_shared on public.project_buckets for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy project_clinical_safety_select_shared on public.project_clinical_safety for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy project_delivery_settings_select_shared on public.project_delivery_settings for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy project_health_current_select_shared on public.project_health_current for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy project_metric_history_select_shared on public.project_metric_history for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy project_team_members_select_shared on public.project_team_members for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy resource_assignments_select_shared on public.resource_assignments for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy risks_select_shared on public.risks for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy sprint_commitments_select_shared on public.sprint_commitments for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy sprint_daily_snapshots_select_shared on public.sprint_daily_snapshots for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy sprints_select_shared on public.sprints for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy status_report_decisions_select_shared on public.status_report_decisions for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy status_reports_select_shared on public.status_reports for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_item_assignees_select_shared on public.work_item_assignees for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_item_attachments_select_shared on public.work_item_attachments for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_item_checklist_items_select_shared on public.work_item_checklist_items for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_item_events_select_shared on public.work_item_events for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_item_links_select_shared on public.work_item_links for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_item_offers_select_shared on public.work_item_offers for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));
create policy work_items_select_shared on public.work_items for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));

-- 8. Files: a project's documents and task attachments open for people it's shared with ----------
create function private.storage_object_shared(p_bucket text, p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_bucket = 'documents' then exists (
      select 1 from public.documents d
      where d.storage_path = p_name and d.project_id = any (private.my_shared_project_ids()))
    when p_bucket in ('attachments', 'evidence') then exists (
      select 1 from public.work_item_attachments a
      where a.storage_path = p_name and a.project_id = any (private.my_shared_project_ids()))
      or exists (
      select 1 from public.documents d
      where d.storage_path = p_name and d.project_id = any (private.my_shared_project_ids()))
    else false
  end;
$$;
revoke execute on function private.storage_object_shared(text, text) from public, anon;
grant execute on function private.storage_object_shared(text, text) to authenticated;

create policy vpmo_objects_select_shared on storage.objects for select to authenticated
  using (bucket_id in ('documents', 'attachments', 'evidence') and private.storage_object_shared(bucket_id, name));
