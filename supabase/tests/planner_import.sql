-- Planner import (one-way): linking a plan, the sync applying buckets, tasks and assignees, tasks
-- removed in Planner, Planner-owned fields locked for people, ORMO-only fields editable, the service
-- RPCs closed to people, disconnecting, read-only organisations, and unlinking. Rolled back.
-- Needs supabase/seed/reports_demo.sql.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/planner_import.sql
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
create or replace function pg_temp.as_service() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  execute 'set local role service_role';
end $$;
create or replace function pg_temp.as_owner() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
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

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  ws1 constant uuid := 'd0000000-0000-4000-8000-000000000101';
  u_pm constant uuid := 'd0000000-0000-4000-8000-000000000004';      -- contributor in Delivery
  u_chair constant uuid := 'd0000000-0000-4000-8000-000000000003';   -- contributor in Delivery
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';  -- viewer in Delivery
  v_p uuid;
  v_other uuid;
  v_task uuid;
  v_native uuid;
  v_res jsonb;
  v_json jsonb;
  v_tasks jsonb;
  v_users jsonb := '{"u1": "PM@reports-demo.test", "u2": {"email": "chair@reports-demo.test", "name": "Chair"}, "u3": {"email": "New.Person@Elsewhere.test", "name": "New Person"}, "u4": {"email": null, "name": "Guest"}}';
  u_admin uuid;
  v_buckets jsonb := '[{"id": "b1", "name": "To do", "order": 0}, {"id": "b2", "name": "To do", "order": 1}]';
  e text;
  n int;
  checks int := 0;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  select id into v_p from public.projects where organisation_id = org and workspace_id = ws1 and archived_at is null order by code limit 1;
  select id into v_other from public.projects where organisation_id = org and workspace_id = ws1 and archived_at is null and id <> v_p order by code limit 1;
  assert v_p is not null and v_other is not null, 'SETUP fixture projects';
  insert into public.work_items (project_id, title) values (v_p, 'Native task before linking') returning id into v_native;
  select profile_id into u_admin from public.organisation_members where organisation_id = org and role = 'admin' limit 1;
  assert u_admin is not null, 'SETUP admin';

  -- Linking needs a connected account.
  perform pg_temp.as_user(u_pm);
  e := pg_temp.err(format($q$select public.link_planner_plan(%L, 'plan-1', 'Plan one')$q$, v_p));
  assert e = 'planner_not_connected', 'link without an account: ' || coalesce(e, 'ok'); checks := checks + 1;
  v_json := public.planner_my_account();
  assert (v_json ->> 'connected')::boolean = false, 'not connected'; checks := checks + 1;

  -- People can't touch the private tables or the service RPCs.
  e := pg_temp.err('select count(*) from private.planner_accounts');
  assert e = '42501', 'accounts table readable: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$select public.planner_save_account(%L, 't', 'o', 'u', 'd', 'x', 's')$q$, u_pm));
  assert e = '42501', 'save_account open to people: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$select public.planner_apply_sync(%L, 'x', '[]', '[]', '{}')$q$, v_p));
  assert e = '42501', 'apply_sync open to people: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$select public.planner_account_token(%L)$q$, u_pm));
  assert e = '42501', 'account_token open to people: ' || coalesce(e, 'ok'); checks := checks + 1;

  -- The edge function saves the account (service role); the OAuth state works once, for its person.
  perform pg_temp.as_service();
  perform public.planner_save_oauth_state(u_pm, 'hash-1', 'verifier', 'https://app/cb');
  assert public.planner_take_oauth_state(u_chair, 'hash-1') is null, 'state taken by someone else'; checks := checks + 1;
  perform public.planner_save_oauth_state(u_pm, 'hash-2', 'verifier', 'https://app/cb');
  v_json := public.planner_take_oauth_state(u_pm, 'hash-2');
  assert v_json ->> 'code_verifier' = 'verifier', 'state returned'; checks := checks + 1;
  assert public.planner_take_oauth_state(u_pm, 'hash-2') is null, 'state used twice'; checks := checks + 1;
  perform public.planner_save_account(u_pm, 'tenant-1', 'oid-1', 'pm@contoso.test', 'P M', 'ciphertext', 'Tasks.Read');

  perform pg_temp.as_user(u_pm);
  v_json := public.planner_my_account();
  assert (v_json ->> 'connected')::boolean and v_json ->> 'username' = 'pm@contoso.test'
     and not v_json ? 'refresh_token_enc', 'my account: ' || v_json::text; checks := checks + 1;

  -- A viewer can't link; a contributor can; the plan can't be linked twice in the organisation.
  perform pg_temp.as_user(u_viewer);
  e := pg_temp.err(format($q$select public.link_planner_plan(%L, 'plan-1', 'Plan one')$q$, v_p));
  assert e = '42501', 'viewer linked: ' || coalesce(e, 'ok'); checks := checks + 1;
  assert not public.planner_can_manage(v_p), 'viewer can manage'; checks := checks + 1;
  perform pg_temp.as_user(u_pm);
  assert public.planner_can_manage(v_p), 'contributor can''t manage'; checks := checks + 1;
  perform public.link_planner_plan(v_p, 'plan-1', 'Plan one', 'group-1');
  assert (select task_source from public.projects where id = v_p) = 'planner_basic', 'task source set'; checks := checks + 1;
  e := pg_temp.err(format($q$select public.link_planner_plan(%L, 'plan-1', 'Again')$q$, v_other));
  assert e = 'planner_plan_linked', 'plan linked twice: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$select public.link_planner_plan(%L, 'plan-2', 'Other')$q$, v_p));
  assert e = 'planner_project_linked', 'project linked twice: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$insert into public.planner_plan_imports (project_id, plan_id) values (%L, 'x')$q$, v_other));
  assert e = '42501', 'direct insert: ' || coalesce(e, 'ok'); checks := checks + 1;
  perform pg_temp.as_user(u_viewer);
  assert (select count(*) from public.planner_plan_imports where project_id = v_p) = 1, 'members read the link'; checks := checks + 1;

  -- First sync: buckets with duplicate names, three tasks, assignees matched by email.
  perform pg_temp.as_service();
  assert exists (select 1 from public.planner_sync_targets(v_p)), 'target listed'; checks := checks + 1;
  v_tasks := '[
    {"id": "t1", "etag": "e1", "title": "Draft plan", "bucket_id": "b1", "percent": 0, "priority": 5, "start": "2026-12-01", "due": "2026-12-20", "order": 1, "assignees": ["u1", "u3"]},
    {"id": "t2", "etag": "e1", "title": "Review", "bucket_id": "b2", "percent": 50, "priority": 1, "due": "2026-12-22", "order": 2, "assignees": ["u2", "u4", "u3"]},
    {"id": "t3", "etag": "e1", "title": "Done thing", "bucket_id": "b1", "percent": 100, "priority": 9, "order": 3, "assignees": []}]';
  v_res := public.planner_apply_sync(v_p, 'Plan one (renamed)', v_buckets, v_tasks, v_users);
  assert (v_res ->> 'created')::int = 3 and (v_res ->> 'unmatched_assignees')::int = 1
     and (v_res ->> 'people_added')::int = 1, 'first sync: ' || v_res::text; checks := checks + 1;
  -- The unmatched assignee became one person without a login (lower-cased email, Microsoft name),
  -- on both tasks; the one with no email stays unmatched.
  assert (select count(*) from public.resources where organisation_id = org and email = 'new.person@elsewhere.test'
            and name = 'New Person' and profile_id is null and is_bookable) = 1, 'person added'; checks := checks + 1;
  assert (select count(*) from public.work_item_assignees a join public.resources r on r.id = a.resource_id
           where r.email = 'new.person@elsewhere.test') = 2, 'new person on both tasks'; checks := checks + 1;
  assert (select count(*) from public.project_buckets where project_id = v_p and external_id in ('b1', 'b2')) = 2
     and exists (select 1 from public.project_buckets where project_id = v_p and name = 'To do (2)'), 'duplicate bucket names'; checks := checks + 1;
  select id into v_task from public.work_items where project_id = v_p and external_id = 't1';
  assert (select status from public.work_items where external_id = 't2' and project_id = v_p) = 'in_progress'
     and (select priority from public.work_items where external_id = 't2' and project_id = v_p) = 'critical'
     and (select status from public.work_items where external_id = 't3' and project_id = v_p) = 'done', 'status and priority'; checks := checks + 1;
  assert (select count(*) from public.work_item_assignees where work_item_id = v_task) = 2, 'assignees matched case-insensitively'; checks := checks + 1;
  assert (select plan_title from public.planner_plan_imports where project_id = v_p) = 'Plan one (renamed)'
     and (select task_count from public.planner_plan_imports where project_id = v_p) = 3, 'link updated'; checks := checks + 1;

  -- People can't change Planner-owned fields, assignees, or add Planner tasks; ORMO-only fields are fine.
  perform pg_temp.as_user(u_pm);
  e := pg_temp.err(format($q$update public.work_items set title = 'Mine now' where id = %L$q$, v_task));
  assert e = 'planner_managed', 'title edited: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$update public.work_items set deleted_at = now() where id = %L$q$, v_task));
  assert e = 'planner_managed', 'task deleted: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$delete from public.work_item_assignees where work_item_id = %L$q$, v_task));
  assert e = 'planner_managed', 'assignee removed: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$insert into public.work_items (project_id, title, external_source, external_id) values (%L, 'Fake', 'planner_basic', 'tx')$q$, v_p));
  assert e = 'planner_managed', 'planner task inserted: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$update public.work_items set story_points = 3, labels = '{x}' where id = %L$q$, v_task));
  assert e is null, 'ORMO-only fields refused: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$update public.work_items set title = 'Still native' where id = %L$q$, v_native));
  assert e is null, 'native task locked: ' || coalesce(e, 'ok'); checks := checks + 1;

  -- Second sync: t1 changed, t2 unchanged (same etag), t3 removed in Planner.
  perform pg_temp.as_service();
  v_tasks := '[
    {"id": "t1", "etag": "e2", "title": "Draft plan v2", "bucket_id": "b2", "percent": 100, "priority": 3, "due": "2026-12-21", "order": 1, "assignees": ["u2"]},
    {"id": "t2", "etag": "e1", "title": "Review", "bucket_id": "b2", "percent": 50, "priority": 1, "due": "2026-12-22", "order": 2, "assignees": ["u2"]}]';
  v_res := public.planner_apply_sync(v_p, 'Plan one (renamed)', v_buckets, v_tasks, v_users);
  assert (v_res ->> 'updated')::int = 1 and (v_res ->> 'removed')::int = 1 and (v_res ->> 'created')::int = 0, 'second sync: ' || v_res::text; checks := checks + 1;
  assert (select title || '/' || status || '/' || coalesce(story_points::text, '') from public.work_items where id = v_task) = 'Draft plan v2/done/3.00',
    'update keeps ORMO fields: ' || (select title || '/' || status || '/' || coalesce(story_points::text, '') from public.work_items where id = v_task); checks := checks + 1;
  assert (select resource_id from public.work_item_assignees where work_item_id = v_task)
       = (select id from public.resources where organisation_id = org and profile_id = u_chair), 'assignee replaced'; checks := checks + 1;
  assert (select deleted_at is not null from public.work_items where project_id = v_p and external_id = 't3'), 't3 soft-deleted'; checks := checks + 1;
  -- t3 back in Planner (restored from its recycle bin): undeleted.
  v_tasks := v_tasks || '[{"id": "t3", "etag": "e1", "title": "Done thing", "bucket_id": "b1", "percent": 100, "priority": 9, "order": 3}]'::jsonb;
  perform public.planner_apply_sync(v_p, null, v_buckets, v_tasks, v_users);
  assert (select deleted_at is null from public.work_items where project_id = v_p and external_id = 't3'), 't3 restored'; checks := checks + 1;

  -- Settings: members read, only admins switch adding people off; then nobody new is added.
  perform pg_temp.as_user(u_viewer);
  assert (public.planner_settings(org) ->> 'create_people')::boolean, 'default on'; checks := checks + 1;
  e := pg_temp.err(format($q$select public.set_planner_create_people(%L, false)$q$, org));
  assert e = '42501', 'viewer switched it: ' || coalesce(e, 'ok'); checks := checks + 1;
  assert public.planner_settings('00000000-0000-4000-8000-000000000999') is null, 'other org settings'; checks := checks + 1;
  perform pg_temp.as_user(u_admin);
  perform public.set_planner_create_people(org, false);
  assert not (public.planner_settings(org) ->> 'create_people')::boolean, 'switched off'; checks := checks + 1;
  perform pg_temp.as_service();
  v_res := public.planner_apply_sync(v_p, null, v_buckets,
    v_tasks || '[{"id": "t9", "etag": "e1", "title": "Off", "bucket_id": "b1", "percent": 0, "order": 9, "assignees": ["u5"]}]'::jsonb,
    v_users || '{"u5": {"email": "another@elsewhere.test", "name": "Another"}}'::jsonb);
  assert (v_res ->> 'people_added')::int = 0 and (v_res ->> 'unmatched_assignees')::int >= 1
     and not exists (select 1 from public.resources where email = 'another@elsewhere.test'), 'added while off: ' || v_res::text; checks := checks + 1;
  perform public.planner_apply_sync(v_p, null, v_buckets, v_tasks, v_users);  -- t9 removed again

  -- Bad payloads are refused.
  e := pg_temp.err(format($q$select public.planner_apply_sync(%L, 'x', '{}', '[]', '{}')$q$, v_p));
  assert e = '22023', 'bad payload: ' || coalesce(e, 'ok'); checks := checks + 1;

  -- A failing account marks its plans needs_connection; they leave the sync targets.
  perform public.planner_account_update(u_pm, null, 'invalid_grant');
  assert (select status from public.planner_plan_imports where project_id = v_p) = 'needs_connection', 'needs_connection'; checks := checks + 1;
  assert not exists (select 1 from public.planner_sync_targets(v_p)), 'needs_connection still a target'; checks := checks + 1;
  -- Reconnecting (saving the account again) makes them active.
  perform public.planner_save_account(u_pm, 'tenant-1', 'oid-1', 'pm@contoso.test', 'P M', 'ciphertext-2', 'Tasks.Read');
  assert (select status from public.planner_plan_imports where project_id = v_p) = 'active', 'active again'; checks := checks + 1;

  -- Read-only organisation: no sync targets.
  update public.organisation_subscriptions set status = 'canceled' where organisation_id = org;
  assert not exists (select 1 from public.planner_sync_targets(v_p)), 'read-only org synced'; checks := checks + 1;
  update public.organisation_subscriptions set status = 'active' where organisation_id = org;

  -- Another contributor takes the plan over with their own account; disconnecting hands it back to nobody.
  perform public.planner_save_account(u_chair, 'tenant-1', 'oid-2', 'chair@contoso.test', 'Chair', 'c', 'Tasks.Read');
  perform pg_temp.as_user(u_chair);
  perform public.use_my_planner_account(v_p);
  assert (select sync_as_profile_id from public.planner_plan_imports where project_id = v_p) = u_chair, 'taken over'; checks := checks + 1;
  n := public.disconnect_planner();
  assert n = 1 and (select status from public.planner_plan_imports where project_id = v_p) = 'needs_connection', 'disconnect'; checks := checks + 1;
  assert (public.planner_my_account() ->> 'connected')::boolean = false, 'disconnected'; checks := checks + 1;

  -- Unlinking keeps the tasks as ordinary, editable ORMO tasks.
  perform pg_temp.as_user(u_viewer);
  e := pg_temp.err(format($q$select public.unlink_planner_plan(%L)$q$, v_p));
  assert e = '42501', 'viewer unlinked: ' || coalesce(e, 'ok'); checks := checks + 1;
  perform pg_temp.as_user(u_pm);
  n := public.unlink_planner_plan(v_p);
  assert n = 4, 'unlinked tasks (t9 deleted in Planner included): ' || n; checks := checks + 1;
  assert (select count(*) from public.work_items where project_id = v_p and external_source is not null) = 0
     and (select task_source from public.projects where id = v_p) = 'native', 'tasks native after unlink'; checks := checks + 1;
  e := pg_temp.err(format($q$update public.work_items set title = 'Editable now' where id = %L$q$, v_task));
  assert e is null, 'still locked after unlink: ' || coalesce(e, 'ok'); checks := checks + 1;

  perform pg_temp.as_owner();
  raise notice 'planner_import: % checks passed', checks;
end $$;

rollback;
