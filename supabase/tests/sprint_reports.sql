-- 3.3 Sprint reports: the forecast input built from stored items, get_sprint_forecast (forecast,
-- trend, burn-up), get_sprint_burndown, get_long_blocked_items, v_sprint_velocity and
-- v_project_cumulative_flow, and what an outsider sees (nothing). Needs
-- supabase/seed/reports_demo.sql. Rolled back.
--   supabase/tests/local/run.sh migrate && run.sh seed &&
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/sprint_reports.sql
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

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  proj constant uuid := 'd0000000-0000-4000-8000-000000001001';
  u_editor constant uuid := 'd0000000-0000-4000-8000-000000000003';
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';
  u_out constant uuid := 'd0000000-0000-4000-8000-000000000006';
  today date := (now() at time zone 'Europe/London')::date;
  start date := (now() at time zone 'Europe/London')::date - 42;
  a uuid; b uuid; c uuid; d uuid; e uuid; f_item uuid; g uuid; h uuid; blk uuid;
  sp uuid; sp2 uuid;
  r jsonb;
  inp jsonb;
  bd jsonb;
  last_row jsonb;
  n int;
  checks int := 0;
begin
  -- Scenario: the project's existing items were deleted before the baseline; four 5-point items
  -- exist from the start, one more from day 20. One is done in each of the first three periods.
  update public.work_items set deleted_at = (start - 10)::timestamptz where project_id = proj and deleted_at is null;
  insert into public.work_items (project_id, title, story_points, created_at) values
    (proj, '3.3 A', 5, (start - 1)::timestamptz), (proj, '3.3 B', 5, (start - 1)::timestamptz),
    (proj, '3.3 C', 5, (start - 1)::timestamptz), (proj, '3.3 D', 5, (start - 1)::timestamptz),
    (proj, '3.3 E', 5, (start + 20)::timestamptz);
  select id into a from public.work_items where project_id = proj and title = '3.3 A';
  select id into b from public.work_items where project_id = proj and title = '3.3 B';
  select id into c from public.work_items where project_id = proj and title = '3.3 C';
  select id into d from public.work_items where project_id = proj and title = '3.3 D';
  select id into e from public.work_items where project_id = proj and title = '3.3 E';
  update public.work_items set status = 'done' where id in (a, b, c);
  update public.work_items set done_at = (start + 3)::timestamptz + interval '12 hours' where id = a;
  update public.work_items set done_at = (start + 16)::timestamptz + interval '12 hours' where id = b;
  update public.work_items set done_at = (start + 30)::timestamptz + interval '12 hours' where id = c;

  -- 1. No settings yet: no input, no forecast.
  perform pg_temp.as_user(u_editor);
  assert private.sprint_forecast_input(proj) is null, 'no baseline, no input';
  r := public.get_sprint_forecast(proj);
  assert r ->> 'forecast' is null and r -> 'input' = 'null'::jsonb, 'no baseline, no forecast';
  checks := checks + 2;

  -- 2. Waterfall: periods are whole 14-day periods since the baseline start.
  insert into public.project_delivery_settings
    (project_id, approach, work_unit, sprint_length_days, baseline_scope, baseline_start, baseline_periods, rag_tolerance_days)
  values (proj, 'waterfall', 'points', 14, 30, start, 6, 10);
  inp := private.sprint_forecast_input(proj);
  assert inp -> 'completed' = '[5, 5, 5]'::jsonb, 'completed per period: ' || (inp -> 'completed')::text;
  assert inp -> 'scopeHistory' = '[20, 25, 25]'::jsonb, 'scope at each period end: ' || (inp -> 'scopeHistory')::text;
  assert private.sprint_forecast_input(proj, 2) -> 'completed' = '[5, 5]'::jsonb, 'truncated input';
  checks := checks + 3;

  r := public.get_sprint_forecast(proj);
  assert (r -> 'forecast' ->> 'periodsClosed')::int = 3 and (r -> 'forecast' ->> 'doneNow')::numeric = 15
     and (r -> 'forecast' ->> 'scopeNow')::numeric = 25, 'forecast from the stored input';
  assert r -> 'forecast' = private.forecast_engine(inp), 'same as the engine on the same input';
  assert jsonb_array_length(r -> 'history') = 3, 'one trend point per closed period';
  assert r -> 'history' -> 2 -> 'status' = r -> 'forecast' -> 'deliveryStatus', 'last trend point is today''s forecast';
  assert (r -> 'burnup' -> 0 ->> 'scope')::numeric = 30 and (r -> 'burnup' -> 0 ->> 'done')::numeric = 0,
    'burn-up starts at the baseline scope';
  assert (r -> 'burnup' -> 3 ->> 'done')::numeric = 15 and r -> 'burnup' -> 3 ? 'forecast',
    'period 3 has actuals and the start of the forecast';
  assert not (r -> 'burnup' -> 2 ? 'forecast'), 'no forecast on past periods';
  assert (select bool_and((x ->> 'forecast')::numeric <= (x ->> 'forecastScope')::numeric)
          from jsonb_array_elements(r -> 'burnup') x where x ? 'forecast'), 'forecast never above forecast scope';
  checks := checks + 8;

  -- What-if overrides reach the engine.
  r := public.get_sprint_forecast(proj, 'rolling3', 1, 4);
  assert (r -> 'forecast' ->> 'velocity')::numeric = 1 and (r -> 'forecast' ->> 'scopeGrowth')::numeric = 4
     and r -> 'forecast' ->> 'deliveryStatus' = 'not_converging', 'what-if: velocity 1, growth 4';
  begin
    perform public.get_sprint_forecast(proj, 'nonsense');
    assert false, 'an unknown basis is refused';
  exception when sqlstate '22023' then null;
  end;
  checks := checks + 2;

  -- A viewer reads it; an outsider gets nothing.
  perform pg_temp.as_user(u_viewer);
  assert public.get_sprint_forecast(proj) -> 'forecast' is not null, 'viewer reads the forecast';
  perform pg_temp.as_user(u_out);
  assert public.get_sprint_forecast(proj) is null, 'outsider: null';
  checks := checks + 2;

  -- 3. Burndown of an active sprint: F (3) done yesterday-ish, G (2) open, H (4) added today.
  perform pg_temp.as_user(u_editor);
  insert into public.work_items (project_id, title, story_points) values (proj, '3.3 F', 3), (proj, '3.3 G', 2);
  select id into f_item from public.work_items where project_id = proj and title = '3.3 F';
  select id into g from public.work_items where project_id = proj and title = '3.3 G';
  insert into public.sprints (project_id, name, start_date, end_date)
  values (proj, '3.3 Sprint', today - 7, today + 6) returning id into sp;
  update public.work_items set sprint_id = sp where id in (f_item, g);
  perform public.start_sprint(sp);
  update public.work_items set status = 'done' where id = f_item;
  insert into public.work_items (project_id, title, story_points, sprint_id) values (proj, '3.3 H', 4, sp);
  select id into h from public.work_items where project_id = proj and title = '3.3 H';
  bd := public.get_sprint_burndown(sp);
  assert (bd ->> 'committed')::numeric = 5, 'committed at start: 5, got ' || (bd ->> 'committed');
  assert (bd -> 'rows' -> 0 ->> 'ideal')::numeric = 5, 'ideal starts at the commitment';
  assert (select (x ->> 'ideal')::numeric from jsonb_array_elements(bd -> 'rows') x order by x ->> 'day' desc limit 1) = 0,
    'ideal ends at 0';
  select x into last_row from jsonb_array_elements(bd -> 'rows') x where x ? 'remaining' order by x ->> 'day' desc limit 1;
  assert last_row is null or (bd ->> 'remaining')::numeric = (last_row ->> 'remaining')::numeric, 'remaining = last day''s';
  if extract(isodow from today) < 6 then
    assert (bd ->> 'remaining')::numeric = 6, 'today: 5 + 4 added − 3 done = 6, got ' || (bd ->> 'remaining');
    assert (last_row ->> 'added')::numeric = 4, 'added today: 4';
    checks := checks + 2;
  end if;
  assert not exists (select 1 from jsonb_array_elements(bd -> 'rows') x where (x ->> 'day')::date > today and x ? 'remaining'),
    'no remaining after today';
  assert bd -> 'forecast' ? 'willLand' and (bd -> 'forecast' ->> 'daysLeft')::int = 6, 'sprint forecast';
  checks := checks + 6;

  -- Holiday dates are skipped.
  perform pg_temp.as_postgres();
  insert into public.holiday_calendars (organisation_id, name) values (org, '3.3 calendar')
    on conflict do nothing;
  insert into public.holiday_dates (organisation_id, calendar_id, date, name)
  select org, id, today + 1, '3.3 closure' from public.holiday_calendars where organisation_id = org and name = '3.3 calendar';
  perform pg_temp.as_user(u_editor);
  assert not exists (select 1 from jsonb_array_elements(public.get_sprint_burndown(sp) -> 'rows') x
                     where (x ->> 'day')::date = today + 1), 'closure day skipped';
  assert not exists (select 1 from jsonb_array_elements(public.get_sprint_burndown(sp) -> 'rows') x
                     where extract(isodow from (x ->> 'day')::date) > 5), 'weekends skipped';
  perform pg_temp.as_user(u_out);
  assert public.get_sprint_burndown(sp) is null, 'outsider: no burndown';
  checks := checks + 3;

  -- 4. Long-blocked items: blocked 30 days ago.
  perform pg_temp.as_user(u_editor);
  update public.work_items set status = 'blocked' where id = d;
  perform pg_temp.as_postgres();
  update public.work_item_events set changed_at = now() - interval '30 days'
  where work_item_id = d and field = 'status' and new_value = 'blocked';
  perform pg_temp.as_user(u_editor);
  assert (select count(*) from public.get_long_blocked_items(proj) where work_item_id = d) = 1, 'blocked 30 days shows';
  assert (select working_days from public.get_long_blocked_items(proj) where work_item_id = d) between 19 and 23,
    'about 21 working days';
  assert not exists (select 1 from public.get_long_blocked_items(proj, 40)), 'threshold respected';
  perform pg_temp.as_user(u_out);
  assert not exists (select 1 from public.get_long_blocked_items(proj)), 'outsider: none';
  checks := checks + 4;

  -- 5. Velocity view after closing; cumulative flow after a snapshot.
  perform pg_temp.as_user(u_editor);
  insert into public.sprints (project_id, name, start_date, end_date)
  values (proj, '3.3 Sprint 2', today + 7, today + 20) returning id into sp2;
  perform public.close_sprint(sp, sp2);
  assert (select completed_units = 3 and committed_units = 5 and say_do_ratio = 0.6 and rolling_average = 3 and recency = 1
          from public.v_sprint_velocity where sprint_id = sp), 'velocity row';
  perform pg_temp.as_postgres();
  perform private.capture_sprint_snapshots();
  perform pg_temp.as_user(u_viewer);
  assert exists (select 1 from public.v_project_cumulative_flow where project_id = proj and snapshot_date = today), 'cumulative flow row';
  perform pg_temp.as_user(u_out);
  assert not exists (select 1 from public.v_sprint_velocity where project_id = proj), 'outsider: no velocity';
  assert not exists (select 1 from public.v_project_cumulative_flow where project_id = proj), 'outsider: no flow';
  checks := checks + 4;

  -- 6. Agile with sprints: periods are closed sprints.
  perform pg_temp.as_postgres();
  update public.project_delivery_settings set approach = 'agile' where project_id = proj;
  perform pg_temp.as_user(u_editor);
  assert jsonb_array_length(private.sprint_forecast_input(proj) -> 'completed') = 1, 'one closed sprint = one period';
  checks := checks + 1;

  raise notice 'sprint_reports: % checks passed', checks;
end $$;

rollback;
