-- 3.1 Sprint schema: who can create, start and close sprints, the state guard, commitments
-- (start, added after start, removed), carry-over on close, closed sprints frozen, the delete
-- guard, daily snapshots and read-only organisations. Needs supabase/seed/reports_demo.sql.
-- Rolled back.
--   supabase/tests/local/run.sh migrate && run.sh seed &&
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/sprints.sql
begin;

create or replace function pg_temp.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_postgres() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
-- Runs a statement and returns the error's hint ('' when it has none), or null when it succeeds.
create or replace function pg_temp.err(p_sql text) returns text language plpgsql as $$
declare
  v_hint text;
  v_state text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint, v_state = returned_sqlstate;
  return coalesce(nullif(v_hint, ''), v_state);
end $$;

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  proj constant uuid := 'd0000000-0000-4000-8000-000000001001';
  u_editor constant uuid := 'd0000000-0000-4000-8000-000000000003';
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';
  u_out constant uuid := 'd0000000-0000-4000-8000-000000000006';
  s1 uuid;
  s2 uuid;
  s3 uuid;
  i_done uuid;
  i_open uuid;
  i_late uuid;
  i_drop uuid;
  r public.sprints;
  n int;
  e text;
  checks int := 0;
begin
  assert private.organisation_is_writable(org), 'SETUP organisation writable';
  -- Four open items with points, one of them done later in the sprint.
  update public.work_items set status = 'not_started', sprint_id = null, story_points = 2
  where project_id = proj and deleted_at is null;
  select id into i_done from public.work_items where project_id = proj and deleted_at is null order by ref limit 1;
  select id into i_open from public.work_items where project_id = proj and deleted_at is null order by ref offset 1 limit 1;
  select id into i_late from public.work_items where project_id = proj and deleted_at is null order by ref offset 2 limit 1;
  select id into i_drop from public.work_items where project_id = proj and deleted_at is null order by ref offset 3 limit 1;
  assert i_drop is not null, 'SETUP four work items';

  -- 1. Delivery settings and sprints: editors yes, viewer and outsider no.
  perform pg_temp.as_user(u_editor);
  insert into public.project_delivery_settings (project_id, work_unit, sprint_length_days) values (proj, 'points', 14);
  insert into public.sprints (project_id, name, start_date, end_date, state, started_at)
  values (proj, 'Sprint 1', current_date, current_date + 13, 'closed', now()) returning id into s1;
  assert (select state = 'planned' and started_at is null from public.sprints where id = s1),
    'a client insert always starts planned';
  insert into public.sprints (project_id, name, start_date, end_date) values (proj, 'Sprint 2', current_date + 14, current_date + 27) returning id into s2;
  insert into public.sprints (project_id, name, start_date, end_date) values (proj, 'Sprint 3', current_date + 28, current_date + 41) returning id into s3;
  checks := checks + 1;
  foreach e in array array[u_viewer::text, u_out::text] loop
    perform pg_temp.as_user(e::uuid);
    assert pg_temp.err(format($s$insert into public.sprints (project_id, name, start_date, end_date)
      values (%L, 'Nope', current_date, current_date)$s$, proj)) in ('42501', '23503'), 'only editors create (' || e || ')';
    assert pg_temp.err(format('select public.start_sprint(%L)', s1)) = '42501', 'only editors start (' || e || ')';
    checks := checks + 2;
  end loop;

  perform pg_temp.as_user(u_editor);
  assert pg_temp.err(format($s$insert into public.sprints (project_id, name, start_date, end_date)
    values (%L, 'Backwards', current_date, current_date - 1)$s$, proj)) = '23514', 'end before start refused';
  assert pg_temp.err(format('update public.sprints set state = %L where id = %L', 'active', s1)) = 'sprint_state_rpc',
    'state only changes through start / close';
  assert pg_temp.err(format('select public.close_sprint(%L)', s1)) = 'sprint_state', 'a planned sprint can''t be closed';
  checks := checks + 3;

  -- 2. Start: commitments for the items in the sprint; one active sprint per project.
  update public.work_items set sprint_id = s1 where id in (i_done, i_open, i_drop);
  r := public.start_sprint(s1);
  assert r.state = 'active' and r.started_at is not null and r.started_by = u_editor, 'started';
  assert (select count(*) = 3 and sum(units_at_start) = 6 and bool_and(not added_after_start)
          from public.sprint_commitments where sprint_id = s1), 'three items committed at 2 points';
  assert pg_temp.err(format('select public.start_sprint(%L)', s2)) = 'sprint_active_exists', 'only one active sprint';
  assert pg_temp.err(format('select public.start_sprint(%L)', s1)) = 'sprint_state', 'can''t start twice';
  checks := checks + 4;

  -- 3. While active: added after start, removed, renamed, not deletable.
  update public.work_items set sprint_id = s1, story_points = 3 where id = i_late;
  assert (select added_after_start and units_at_start = 3 from public.sprint_commitments
          where sprint_id = s1 and work_item_id = i_late), 'joining an active sprint is recorded as added';
  update public.work_items set sprint_id = null where id = i_drop;
  assert (select removed_at is not null from public.sprint_commitments where sprint_id = s1 and work_item_id = i_drop),
    'leaving an active sprint stamps removed_at';
  assert pg_temp.err(format('update public.sprints set name = %L, capacity_units = 20 where id = %L', 'Sprint 1a', s1)) is null,
    'an active sprint can be renamed and re-sized';
  assert pg_temp.err(format('delete from public.sprints where id = %L', s1)) = 'sprint_started', 'a started sprint can''t be deleted';
  assert pg_temp.err('insert into public.sprint_commitments (project_id, sprint_id, work_item_id) values ('
    || quote_literal(proj) || ',' || quote_literal(s2) || ',' || quote_literal(i_open) || ')') = '42501',
    'clients can''t write commitments';
  checks := checks + 5;

  -- 4. Snapshot (system), idempotent per day.
  update public.work_items set status = 'done' where id = i_done;
  perform pg_temp.as_postgres();
  perform private.capture_sprint_snapshots();
  perform private.capture_sprint_snapshots();
  assert (select count(*) from public.sprint_daily_snapshots where project_id = proj) = 1, 'one row per project per day';
  assert (select sprint_id = s1 and sprint_scope_units = 7 and sprint_done_units = 2 and done_units >= 2
          from public.sprint_daily_snapshots where project_id = proj), 'sprint scope 2+2+3, done 2';
  checks := checks + 2;

  -- 5. Close with carry-over to a planned sprint.
  perform pg_temp.as_user(u_editor);
  assert pg_temp.err(format('select public.close_sprint(%L, %L)', s1, s1)) = 'sprint_carry_target', 'carry target must be planned';
  r := public.close_sprint(s1, s2);
  assert r.state = 'closed' and r.committed_units = 6 and r.completed_units = 2 and r.added_units = 3 and r.removed_units = 2,
    'frozen totals: committed 6, completed 2, added 3, removed 2';
  assert (select sprint_id = s2 from public.work_items where id = i_open)
     and (select sprint_id = s2 from public.work_items where id = i_late), 'unfinished items carried to Sprint 2';
  assert (select sprint_id = s1 from public.work_items where id = i_done), 'done items stay in the closed sprint';
  assert (select count(*) = 2 from public.work_item_events
          where field = 'carry_over' and old_value = s1::text and new_value = s2::text), 'carry-over events';
  assert exists (select 1 from public.work_item_events where work_item_id = i_open and field = 'sprint'), 'sprint move logged';
  checks := checks + 5;

  -- 6. Closed sprints are frozen.
  assert pg_temp.err(format('update public.sprints set name = %L where id = %L', 'x', s1)) = 'sprint_closed', 'closed sprint read-only';
  assert pg_temp.err(format('update public.work_items set sprint_id = %L where id = %L', s1, i_open)) = 'sprint_closed',
    'no item joins a closed sprint';
  assert pg_temp.err(format('update public.work_items set sprint_id = null where id = %L', i_done)) = 'sprint_closed',
    'no item leaves a closed sprint';
  assert pg_temp.err(format('delete from public.sprints where id = %L', s1)) = 'sprint_started', 'closed sprint not deletable';
  checks := checks + 4;

  -- 7. Start the next one, close to the backlog; an unused planned sprint can be deleted.
  r := public.start_sprint(s2);
  assert (select count(*) = 2 from public.sprint_commitments where sprint_id = s2 and not added_after_start), 'carried items committed';
  r := public.close_sprint(s2);
  assert (select sprint_id is null from public.work_items where id = i_open), 'carried to the backlog';
  assert pg_temp.err(format('delete from public.sprints where id = %L', s3)) is null, 'a planned, unused sprint can be deleted';
  checks := checks + 3;

  -- 8. Read-only organisation: no new sprint, no start.
  perform pg_temp.as_postgres();
  insert into public.sprints (project_id, name, start_date, end_date) values (proj, 'Sprint 4', current_date, current_date + 13) returning id into s3;
  update public.organisation_subscriptions set plan = 'trial', status = null, trial_ends_at = now() - interval '1 day'
  where organisation_id = org;
  assert not private.organisation_is_writable(org), 'SETUP organisation read-only';
  perform pg_temp.as_user(u_editor);
  assert pg_temp.err(format($s$insert into public.sprints (project_id, name, start_date, end_date)
    values (%L, 'Late', current_date, current_date)$s$, proj)) = 'org_read_only', 'read-only: no new sprint';
  assert pg_temp.err(format('select public.start_sprint(%L)', s3)) = 'org_read_only', 'read-only: no start';
  assert (select count(*) from public.sprints where project_id = proj) >= 3, 'read-only: reads still work';
  checks := checks + 3;

  raise notice 'sprints: % checks passed', checks;
end $$;

rollback;
