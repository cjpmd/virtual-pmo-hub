-- GL-31: sharing a project with a person or another workspace in the same organisation.
-- View shows the project and its records and nothing else; contribute adds the project writes
-- (never the project record, deletes or re-sharing) for paid roles only; who may share; the checks on
-- grantees; leaving and revoking; removed members; access rules; files. Rolled back.
-- Needs supabase/seed/reports_demo.sql.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/project_sharing.sql
begin;

create or replace function pg_temp.as_user(p_user uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::int))
  )::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_owner() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
-- An error's hint, else its SQLSTATE; null when the statement succeeded.
create or replace function pg_temp.err(p_sql text) returns text language plpgsql as $$
declare
  h text;
  s text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics h = pg_exception_hint, s = returned_sqlstate;
  return coalesce(nullif(h, ''), s);
end $$;
-- Rows of one project visible to the caller in a few representative tables.
create or replace function pg_temp.seen(p_project uuid) returns text language plpgsql as $$
begin
  return format('projects=%s risks=%s tasks=%s milestones=%s health=%s team=%s',
    (select count(*) from public.projects where id = p_project),
    (select count(*) from public.risks where project_id = p_project),
    (select count(*) from public.work_items where project_id = p_project),
    (select count(*) from public.milestones where project_id = p_project),
    (select count(*) from public.project_health_current where project_id = p_project),
    (select count(*) from public.project_team_members where project_id = p_project));
end $$;

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  ws1 constant uuid := 'd0000000-0000-4000-8000-000000000101';
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_chair constant uuid := 'd0000000-0000-4000-8000-000000000003';   -- contributor in Delivery
  u_pm constant uuid := 'd0000000-0000-4000-8000-000000000004';      -- contributor in Delivery, the project's manager
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';  -- viewer in Delivery
  u_ext constant uuid := 'd0000000-0000-4000-8000-0000000031a1';     -- contributor, no workspace
  u_corp constant uuid := 'd0000000-0000-4000-8000-0000000031a2';    -- contributor in Corporate PMO
  u_corpview constant uuid := 'd0000000-0000-4000-8000-0000000031a3';-- contributor org role, viewer in Corporate PMO
  u_free constant uuid := 'd0000000-0000-4000-8000-0000000031a4';    -- org viewer, no workspace
  ws2 uuid;
  ws3 uuid;
  v_p uuid;
  v_other uuid;
  v_share uuid;
  v_ws_share uuid;
  v_risk uuid;
  v_task uuid;
  v_seen_before text;
  v_path text;
  v_json jsonb;
  e text;
  checks int := 0;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  select id into v_p from public.projects where organisation_id = org and workspace_id = ws1 and archived_at is null
    and exists (select 1 from public.risks r where r.project_id = projects.id)
    and exists (select 1 from public.work_items w where w.project_id = projects.id)
  order by code limit 1;
  select id into v_other from public.projects where organisation_id = org and workspace_id = ws1 and id <> v_p limit 1;
  select id into v_task from public.work_items where project_id = v_p limit 1;
  assert v_p is not null and v_other is not null and v_task is not null, 'SETUP fixture project';
  update public.projects set manager_id = (select id from public.resources where organisation_id = org and profile_id = u_pm)
  where id = v_p;
  insert into public.workspaces (organisation_id, name) values (org, 'Corporate PMO') returning id into ws2;
  insert into public.workspaces (organisation_id, name) values (org, 'Old team') returning id into ws3;
  update public.workspaces set archived_at = now() where id = ws3;
  insert into auth.users (id, email) values (u_ext, 'ext@example.com'), (u_corp, 'corp@example.com'),
    (u_corpview, 'corpview@example.com'), (u_free, 'free@example.com');
  insert into public.organisation_members (organisation_id, profile_id, role) values
    (org, u_ext, 'contributor'), (org, u_corp, 'contributor'), (org, u_corpview, 'contributor'), (org, u_free, 'viewer');
  insert into public.workspace_members (workspace_id, organisation_id, profile_id, role) values
    (ws2, org, u_corp, 'contributor'), (ws2, org, u_corpview, 'viewer');

  -- Nothing is visible before sharing.
  perform pg_temp.as_user(u_ext);
  assert pg_temp.seen(v_p) = 'projects=0 risks=0 tasks=0 milestones=0 health=0 team=0', 'SETUP outsider sees ' || pg_temp.seen(v_p);
  assert public.project_sharing(v_p) is null, 'no sharing info before a share';
  perform pg_temp.as_owner();
  set local role postgres;
  v_seen_before := (select format('projects=1 risks=%s tasks=%s milestones=%s health=%s team=%s',
    (select count(*) from public.risks where project_id = v_p), (select count(*) from public.work_items where project_id = v_p),
    (select count(*) from public.milestones where project_id = v_p), (select count(*) from public.project_health_current where project_id = v_p),
    (select count(*) from public.project_team_members where project_id = v_p)));
  checks := checks + 2;

  -- Who may share: the project's manager (contributor in its workspace) and workspace managers+; not
  -- other contributors, viewers or outsiders.
  perform pg_temp.as_user(u_chair);
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_ext)) = '42501', 'contributor who isn''t the PM refused';
  perform pg_temp.as_user(u_viewer);
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_ext)) = '42501', 'viewer refused';
  perform pg_temp.as_user(u_ext);
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_corp)) = '42501', 'outsider refused';
  checks := checks + 3;

  -- Checks on the grantee.
  perform pg_temp.as_user(u_pm);
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_pm)) = 'share_self', 'self';
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_viewer)) = 'share_has_access', 'home member';
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_admin)) = 'share_has_access', 'org admin';
  assert pg_temp.err(format('select public.share_project(%L, %L, null, ''contribute'')', v_p, u_free)) = 'share_needs_paid_role', 'viewer can''t contribute';
  assert pg_temp.err(format('select public.share_project(%L, null, %L)', v_p, ws1)) = 'share_home_workspace', 'home workspace';
  assert pg_temp.err(format('select public.share_project(%L, null, %L)', v_p, ws3)) = 'share_workspace_archived', 'archived workspace';
  assert pg_temp.err(format('select public.share_project(%L, %L, %L)', v_p, u_ext, ws2)) = '22023', 'one grantee only';
  assert pg_temp.err(format('select public.share_project(%L, %L, null, ''edit'')', v_p, u_ext)) = '22023', 'bad access';
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, gen_random_uuid())) = 'not_a_member', 'not a member';
  checks := checks + 9;

  -- View share.
  v_share := public.share_project(v_p, u_ext, null, 'view');
  perform pg_temp.as_user(u_ext);
  assert pg_temp.seen(v_p) = v_seen_before, format('view shows the project (%s, expected %s)', pg_temp.seen(v_p), v_seen_before);
  assert (select count(*) from public.projects where organisation_id = org) = 1, 'only the shared project';
  assert (select count(*) from public.v_projects where id = v_p) = 1, 'v_projects row';
  assert pg_temp.seen(v_other) like 'projects=0 risks=0 tasks=0%', 'other projects stay hidden';
  v_json := public.project_sharing(v_p);
  assert v_json ->> 'access' = 'view' and not (v_json ->> 'can_share')::boolean and v_json -> 'shares' = '[]'::jsonb
     and v_json ->> 'home_workspace_name' = 'Delivery' and (v_json ->> 'my_share_id')::uuid = v_share, 'sharing info for a viewer: ' || v_json::text;
  assert (select access from public.projects_shared_with_me(org) where project_id = v_p) = 'view', 'Shared with me';
  assert not (select can_edit from public.project_permissions(v_p)), 'view can''t edit';
  e := pg_temp.err(format('insert into public.risks (organisation_id, workspace_id, project_id, title, probability, impact) values (%L, %L, %L, ''GL-31'', 2, 2)', org, ws1, v_p));
  assert e = '42501', 'view can''t add a risk: ' || coalesce(e, 'allowed');
  update public.work_items set title = 'GL-31 view' where id = v_task;
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_corp)) = '42501', 'grantee can''t re-share';
  checks := checks + 9;

  -- Contribute.
  perform pg_temp.as_user(u_pm);
  perform public.set_project_share_access(v_share, 'contribute');
  perform pg_temp.as_user(u_ext);
  assert (select title from public.work_items where id = v_task) <> 'GL-31 view', 'the view-only update changed nothing';
  insert into public.risks (organisation_id, workspace_id, project_id, title, probability, impact) values (org, ws1, v_p, 'GL-31 risk', 2, 2) returning id into v_risk;
  update public.work_items set title = 'GL-31 contribute' where id = v_task;
  assert (select title from public.work_items where id = v_task) = 'GL-31 contribute', 'contribute edits tasks';
  select * into v_json from (select to_jsonb(x) from public.project_permissions(v_p) x) t;
  assert (v_json ->> 'can_edit')::boolean and not (v_json ->> 'can_delete')::boolean and not (v_json ->> 'can_manage_project')::boolean,
    'contribute: edit, no delete or manage';
  update public.projects set name = 'GL-31 renamed' where id = v_p;
  assert (select name from public.projects where id = v_p) <> 'GL-31 renamed', 'contribute can''t edit the project record';
  delete from public.risks where id = v_risk;
  assert exists (select 1 from public.risks where id = v_risk), 'contribute can''t delete';
  e := pg_temp.err(format('insert into public.risks (organisation_id, workspace_id, project_id, title, probability, impact) values (%L, %L, %L, ''GL-31'', 2, 2)', org, ws1, v_other));
  assert e in ('42501', '23503'), 'contribute stays on the shared project: ' || coalesce(e, 'allowed');
  assert public.project_sharing(v_p) ->> 'access' = 'contribute', 'sharing info says contribute';
  checks := checks + 7;

  -- A contribute share to an org viewer is refused; turning an existing one to contribute too.
  perform pg_temp.as_user(u_pm);
  v_share := public.share_project(v_p, u_free, null, 'view');
  assert pg_temp.err(format('select public.set_project_share_access(%L, ''contribute'')', v_share)) = 'share_needs_paid_role', 'upgrade refused for a viewer';
  checks := checks + 1;

  -- Workspace share: members of Corporate PMO; contribute for its contributors, view for its viewers.
  v_ws_share := public.share_project(v_p, null, ws2, 'contribute');
  perform pg_temp.as_user(u_corp);
  assert pg_temp.seen(v_p) like 'projects=1%', 'workspace member sees it';
  assert private.can_edit_project(v_p), 'workspace contributor contributes';
  perform pg_temp.as_user(u_corpview);
  assert pg_temp.seen(v_p) like 'projects=1%', 'workspace viewer sees it';
  assert not private.can_edit_project(v_p), 'workspace viewer only views';
  assert (select access from public.projects_shared_with_me(org) where project_id = v_p) = 'view', 'viewer''s list says view';
  checks := checks + 5;

  -- Who sees the share rows: home members (all), grantees (their own), not others.
  perform pg_temp.as_user(u_viewer);
  assert (select count(*) from public.project_shares where project_id = v_p) = 3, 'home viewer sees all shares';
  assert jsonb_array_length(public.project_sharing(v_p) -> 'shares') = 3, 'home members get the share list';
  perform pg_temp.as_user(u_ext);
  assert (select count(*) from public.project_shares) = 1, 'grantee sees only their own share';
  perform pg_temp.as_user(u_pm);
  v_json := public.project_share_targets(v_p);
  assert jsonb_array_length(v_json -> 'workspaces') = 1 and v_json -> 'workspaces' -> 0 ->> 'name' = 'Corporate PMO', 'targets: other active workspaces';
  assert exists (select 1 from jsonb_array_elements(v_json -> 'people') x where (x ->> 'profile_id')::uuid = u_viewer and (x ->> 'has_access')::boolean),
    'targets flag people with access';
  assert not exists (select 1 from jsonb_array_elements(v_json -> 'people') x where (x ->> 'profile_id')::uuid = u_pm), 'targets leave out me';
  perform pg_temp.as_user(u_chair);
  assert pg_temp.err(format('select public.project_share_targets(%L)', v_p)) = '42501', 'targets only for sharers';
  checks := checks + 7;

  -- Files: a project document opens for the grantee, not for others.
  perform pg_temp.as_owner();
  insert into public.documents (organisation_id, workspace_id, scope, project_id, file_name, mime_type, size_bytes, storage_path)
  values (org, ws1, 'project', v_p, 'gl31.pdf', 'application/pdf', 1, org || '/' || ws1 || '/gl31.pdf')
  returning storage_path into v_path;
  perform pg_temp.as_user(u_ext);
  assert private.storage_object_shared('documents', v_path), 'grantee opens the file';
  perform pg_temp.as_user(u_free);
  assert private.storage_object_shared('documents', v_path), 'view grantee opens the file';
  perform pg_temp.as_owner();
  delete from public.project_shares where profile_id = u_free;
  perform pg_temp.as_user(u_free);
  assert not private.storage_object_shared('documents', v_path), 'not after revoke';
  checks := checks + 3;

  -- Access rules (GL-23): a password session loses shared access when Microsoft sign-in is required.
  perform pg_temp.as_owner();
  insert into public.organisation_join_settings (organisation_id, microsoft_signin_required) values (org, true)
  on conflict (organisation_id) do update set microsoft_signin_required = true;
  perform pg_temp.as_user(u_ext);
  assert pg_temp.seen(v_p) like 'projects=0 risks=0%', 'access rules apply to shares';
  perform pg_temp.as_owner();
  update public.organisation_join_settings set microsoft_signin_required = false where organisation_id = org;
  checks := checks + 1;

  -- Archived home workspace: contribute drops to view.
  update public.workspaces set archived_at = now() where id = ws1;
  perform pg_temp.as_user(u_ext);
  assert pg_temp.seen(v_p) like 'projects=1%' and not private.can_edit_project(v_p), 'archived home: view only';
  perform pg_temp.as_owner();
  update public.workspaces set archived_at = null where id = ws1;
  checks := checks + 1;

  -- Leaving, revoking, removal from the organisation.
  perform pg_temp.as_user(u_ext);
  e := pg_temp.err(format('select public.revoke_project_share(%L)', v_ws_share));
  assert e = '42501', 'grantee can''t revoke others: ' || coalesce(e, 'allowed');
  perform public.revoke_project_share((public.project_sharing(v_p) ->> 'my_share_id')::uuid);
  assert pg_temp.seen(v_p) = 'projects=0 risks=0 tasks=0 milestones=0 health=0 team=0', 'left: nothing visible';
  perform pg_temp.as_user(u_pm);
  perform public.revoke_project_share(v_ws_share);
  perform pg_temp.as_user(u_corp);
  assert pg_temp.seen(v_p) like 'projects=0%' and not private.can_edit_project(v_p), 'revoked: nothing';
  perform pg_temp.as_user(u_pm);
  v_share := public.share_project(v_p, u_corp, null, 'contribute');
  perform pg_temp.as_user(u_admin);
  perform public.remove_member(org, u_corp);
  assert not exists (select 1 from public.project_shares where id = v_share), 'removing the member removes the share';
  checks := checks + 5;

  -- Read-only organisation: no new shares.
  perform pg_temp.as_owner();
  update public.organisation_subscriptions set status = 'canceled' where organisation_id = org;
  perform pg_temp.as_user(u_pm);
  assert pg_temp.err(format('select public.share_project(%L, %L)', v_p, u_ext)) = 'org_read_only', 'read-only refuses sharing';
  checks := checks + 1;

  raise notice 'project_sharing: % checks passed', checks;
end $$;

rollback;
