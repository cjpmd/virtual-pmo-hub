-- Planner two-way, part A (docs/sql/planner-two-way.sql): the organisation switch, choosing a
-- project's mode, the guards by mode, the outbox, base snapshots and conflicts, and the service RPCs
-- closed to people. Rolled back. Needs supabase/seed/reports_demo.sql and part A applied.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/planner_two_way.sql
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
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';  -- viewer in Delivery
  u_admin uuid;
  v_p uuid;
  v_task uuid;
  v_conflict uuid;
  v_upd bigint;
  v_asg bigint;
  v_json jsonb;
  e text;
  n int;
  checks int := 0;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  select id into v_p from public.projects where organisation_id = org and workspace_id = ws1 and archived_at is null order by code limit 1;
  select profile_id into u_admin from public.organisation_members where organisation_id = org and role = 'admin' limit 1;
  assert v_p is not null and u_admin is not null, 'SETUP fixture';

  perform pg_temp.as_service();
  perform public.planner_save_account(u_pm, 'tenant-1', 'oid-1', 'pm@contoso.test', 'P M', 'ciphertext', 'Tasks.Read offline_access');
  perform pg_temp.as_user(u_pm);
  perform public.link_planner_plan(v_p, 'plan-tw', 'Two-way plan');
  perform pg_temp.as_service();
  perform public.planner_apply_sync(v_p, 'Two-way plan', '[{"id": "b1", "name": "To do", "order": 0}]',
    '[{"id": "t1", "etag": "e1", "title": "Draft", "bucket_id": "b1", "percent": 0, "priority": 5, "due": "2026-12-20", "order": 1, "assignees": ["u1"]}]',
    '{"u1": "PM@reports-demo.test"}');
  select id into v_task from public.work_items where project_id = v_p and external_id = 't1';
  assert v_task is not null, 'SETUP synced task';

  -- New links are read-only sync, and read-only stays locked as before.
  assert (select sync_mode from public.planner_plan_imports where project_id = v_p) = 'read_only', 'default mode'; checks := checks + 1;
  perform pg_temp.as_user(u_pm);
  e := pg_temp.err(format($q$update public.work_items set title = 'Mine' where id = %L$q$, v_task));
  assert e = 'planner_managed', 'read-only title edited: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$delete from public.work_item_assignees where work_item_id = %L$q$, v_task));
  assert e = 'planner_managed', 'read-only assignee removed: ' || coalesce(e, 'ok'); checks := checks + 1;
  assert (public.planner_settings(org) ->> 'two_way_allowed')::boolean = false, 'switch off by default'; checks := checks + 1;

  -- Two-way needs the organisation switch (admins only) and a write-scoped account.
  e := pg_temp.err(format($q$select public.set_planner_sync_mode(%L, 'two_way_ormo')$q$, v_p));
  assert e = 'planner_two_way_off', 'two-way while off: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$select public.set_planner_two_way_allowed(%L, true)$q$, org));
  assert e = '42501', 'non-admin switched it on: ' || coalesce(e, 'ok'); checks := checks + 1;
  perform pg_temp.as_user(u_admin);
  perform public.set_planner_two_way_allowed(org, true);
  perform pg_temp.as_user(u_pm);
  e := pg_temp.err(format($q$select public.set_planner_sync_mode(%L, 'two_way_ormo')$q$, v_p));
  assert e = 'planner_write_scope', 'two-way with a read-only account: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$select public.set_planner_sync_mode(%L, 'both_ways')$q$, v_p));
  assert e = 'planner_sync_mode', 'unknown mode: ' || coalesce(e, 'ok'); checks := checks + 1;
  perform pg_temp.as_service();
  perform public.planner_save_account(u_pm, 'tenant-1', 'oid-1', 'pm@contoso.test', 'P M', 'ciphertext', 'Tasks.ReadWrite offline_access');
  perform pg_temp.as_user(u_viewer);
  e := pg_temp.err(format($q$select public.set_planner_sync_mode(%L, 'two_way_ormo')$q$, v_p));
  assert e = '42501', 'viewer changed the mode: ' || coalesce(e, 'ok'); checks := checks + 1;
  perform pg_temp.as_user(u_pm);
  perform public.set_planner_sync_mode(v_p, 'two_way_ormo');
  assert (select sync_mode from public.planner_plan_imports where project_id = v_p) = 'two_way_ormo'
     and (select sync_mode_changed_by from public.planner_plan_imports where project_id = v_p) = u_pm, 'mode set'; checks := checks + 1;

  -- Two-way: people edit synced tasks and assignees; each edit is queued once per task.
  e := pg_temp.err(format($q$update public.work_items set title = 'Draft v2' where id = %L$q$, v_task));
  assert e is null, 'two-way title refused: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$update public.work_items set finish_date = '2026-12-31', priority = 'high' where id = %L$q$, v_task));
  assert e is null, 'two-way dates refused: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$update public.work_items set external_etag = 'forged' where id = %L$q$, v_task));
  assert e = 'planner_managed', 'link column edited: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err(format($q$delete from public.work_item_assignees where work_item_id = %L$q$, v_task));
  assert e is null, 'two-way assignee refused: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err('select count(*) from private.planner_outbox');
  assert e = '42501', 'outbox readable: ' || coalesce(e, 'ok'); checks := checks + 1;
  e := pg_temp.err('select * from public.planner_outbox_take(10)');
  assert e = '42501', 'outbox_take open to people: ' || coalesce(e, 'ok'); checks := checks + 1;

  perform pg_temp.as_owner();
  select count(*) into n from private.planner_outbox where work_item_id = v_task and sent_at is null and op = 'update';
  assert n = 1, 'one open update row: ' || n; checks := checks + 1;
  assert (select fields from private.planner_outbox where work_item_id = v_task and op = 'update' and sent_at is null)
         @> array['title', 'due', 'priority'], 'fields accumulated'; checks := checks + 1;
  assert exists (select 1 from private.planner_outbox where work_item_id = v_task and op = 'assignees'), 'assignee change queued'; checks := checks + 1;

  -- The sync's own writes don't queue anything.
  perform pg_temp.as_service();
  perform public.planner_apply_sync(v_p, 'Two-way plan', '[{"id": "b1", "name": "To do", "order": 0}]',
    '[{"id": "t1", "etag": "e2", "title": "From Planner", "bucket_id": "b1", "percent": 50, "priority": 5, "due": "2026-12-20", "order": 1, "assignees": ["u1"]}]',
    '{"u1": "PM@reports-demo.test"}');
  perform pg_temp.as_owner();
  assert (select count(*) from private.planner_outbox where work_item_id = v_task) = 2, 'sync queued its own writes'; checks := checks + 1;

  -- Service RPCs: take, fail with back-off, finish; base and conflicts.
  select id into v_upd from private.planner_outbox where work_item_id = v_task and op = 'update';
  select id into v_asg from private.planner_outbox where work_item_id = v_task and op = 'assignees';
  perform pg_temp.as_service();
  select count(*) into n from public.planner_outbox_take(10) t where t.work_item_id = v_task;
  assert n = 2, 'due rows taken: ' || n; checks := checks + 1;
  perform public.planner_outbox_finish(v_upd, 'HTTP 503');
  select count(*) into n from public.planner_outbox_take(10) t where t.work_item_id = v_task;
  assert n = 1, 'failed row backed off: ' || n; checks := checks + 1;
  perform public.planner_outbox_finish(v_asg);
  select count(*) into n from public.planner_outbox_take(10) t where t.work_item_id = v_task;
  assert n = 0, 'sent row taken again: ' || n; checks := checks + 1;
  perform public.planner_record_base(v_task, 't1', 'e2', '{"title": "From Planner"}');
  perform public.planner_record_base(v_task, 't1', 'e3', '{"title": "Agreed"}');
  perform pg_temp.as_owner();
  assert (select etag || (base ->> 'title') from private.planner_task_state where work_item_id = v_task) = 'e3Agreed', 'base upserted'; checks := checks + 1;
  perform pg_temp.as_service();
  v_conflict := public.planner_log_conflict(v_task, 'title', '"Draft v2"', '"From Planner"', 'ormo');
  assert v_conflict is not null, 'conflict logged'; checks := checks + 1;

  -- Members (viewers too) read conflicts; nobody writes them directly.
  perform pg_temp.as_user(u_viewer);
  assert (select count(*) from public.planner_sync_conflicts where project_id = v_p) = 1, 'viewer reads conflicts'; checks := checks + 1;
  perform pg_temp.as_user(u_pm);
  e := pg_temp.err(format($q$update public.planner_sync_conflicts set winner = 'planner' where id = %L$q$, v_conflict));
  e := coalesce(e, case when (select winner from public.planner_sync_conflicts where id = v_conflict) = 'ormo' then 'unchanged' end);
  assert e in ('42501', 'unchanged'), 'conflict edited: ' || coalesce(e, 'ok'); checks := checks + 1;

  -- Switching the organisation off returns two-way plans to read-only, and the lock is back.
  perform pg_temp.as_user(u_admin);
  perform public.set_planner_two_way_allowed(org, false);
  assert (select sync_mode from public.planner_plan_imports where project_id = v_p) = 'read_only', 'reverted to read-only'; checks := checks + 1;
  perform pg_temp.as_user(u_pm);
  e := pg_temp.err(format($q$update public.work_items set title = 'Again' where id = %L$q$, v_task));
  assert e = 'planner_managed', 'locked again: ' || coalesce(e, 'ok'); checks := checks + 1;

  -- Read-only organisations: no mode change.
  perform pg_temp.as_owner();
  update public.organisation_subscriptions set status = 'canceled' where organisation_id = org;
  perform pg_temp.as_user(u_admin);
  e := pg_temp.err(format($q$select public.set_planner_two_way_allowed(%L, true)$q$, org));
  assert e = 'org_read_only', 'switched on while read-only: ' || coalesce(e, 'ok'); checks := checks + 1;

  perform pg_temp.as_owner();
  raise notice 'planner_two_way: % checks passed', checks;
end $$;

rollback;
