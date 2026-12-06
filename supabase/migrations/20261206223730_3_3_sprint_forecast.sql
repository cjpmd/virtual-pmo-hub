-- Work package 3.3 Sprint reports and the evidence-based forecast in the database.
-- Migration supabase/migrations/<version>_3_3_sprint_forecast.sql (this SQL); applied to production 06/12/2026.
--
-- Additive only: functions, two views and grants. No table, no data change, no drop.
--
-- AGENTS.md: no forecast or RAG in the browser. services/forecast.ts stays as the specification
-- (and the parity reference); the screens now read everything below.
--
--   A. private.forecast_round1(x)           JS Math.round(x * 10) / 10 (half up, also for negatives).
--   B. private.forecast_finish_period(...)  simulateFinish() from forecast.ts.
--   C. private.forecast_engine(input, basis, velocity, scope_growth)
--        getProjectForecast() line for line, on float8 like JavaScript numbers. Input and output
--        are the ForecastInput / ForecastResult shapes as JSON (camelCase, dates YYYY-MM-DD).
--        Copy fix (build plan 3.3): "which the team has achieved never" now reads "which the team
--        has not yet achieved". Parity: supabase/tests/forecast_parity.sql + scripts/forecast-parity.ts.
--   D. private.sprint_forecast_input(project, periods)
--        forecastInputFor() from the stored data: project_delivery_settings (null until a baseline
--        scope, start and periods are saved), periods = closed sprints (agile / hybrid with
--        sprints) or whole periods since the baseline start (waterfall), completed per period =
--        units of items done in that period, scope history = units of items that existed at
--        each period end (deleted ones until they were deleted; cancelled ones never).
--   E. public.get_sprint_forecast(project, basis, velocity, scope_growth)
--        { input, forecast, history, burnup }: the forecast (what-if overrides optional), the
--        forecast as it stood at each closed period (for the trend), and the burn-up rows
--        (actuals to today, then the forecast line and its best–worst range).
--   F. public.get_sprint_burndown(sprint)
--        Working days (weekends and the organisation's holiday dates skipped), the ideal line,
--        remaining per day from the items' done dates and commitments, scope added mid-sprint,
--        and the in-sprint forecast (getSprintForecast()). Rebuilt from the items, so it is exact
--        to the day and works for days before the nightly snapshot existed.
--   G. public.get_long_blocked_items(project, min_days)
--        Items blocked for more than min_days working days (since their last change to blocked).
--   H. public.v_sprint_velocity      closed sprints: committed, completed, added, removed,
--                                    say / do ratio and the rolling 3-sprint average.
--      public.v_project_cumulative_flow   sprint_daily_snapshots: to do, in progress, done per day.
--
-- Every public function and view is SECURITY INVOKER: the caller's RLS decides what they see
-- (a project the caller can't read returns null / no rows). The private helpers they call are
-- granted to authenticated for that reason; none of them reads a table except D, F and G's
-- helpers, which read through the caller's RLS as well.
--
-- Proposal (not built), as 3.3 asks: how the sprint forecast should feed v_project_divergence.
--   v_project_divergence compares a project's declared status with the evidence. For a project
--   with project_delivery_settings and three or more closed periods, add one evidence row per
--   project: dimension 'schedule', source 'sprint_forecast', evidenced RAG = forecast_engine's
--   evidencedRag (Grey is no evidence and adds nothing), detail = forecastFinishDate and
--   daysVsBaseline. It should read a stored value, not call the engine per row: a nightly
--   column on sprint_daily_snapshots (forecast_rag, forecast_finish, days_vs_baseline, written
--   by capture_sprint_snapshots right after the snapshot), so divergence and health stay cheap
--   and the evidence is the same all day. Divergence then flags a project whose declared
--   schedule RAG is Green while the stored sprint forecast is Red (or two steps apart), with the
--   usual justification flow. Needs: a migration adding the three columns, the capture step,
--   and the divergence view change; the health refresh is not affected.

-- =====================================================================================
-- A + B. Small helpers
-- =====================================================================================
create function private.forecast_round1(x float8)
returns float8
language sql
immutable
set search_path = ''
as $$ select floor(x * 10 + 0.5) / 10 $$;

-- First period (counting from the baseline start) where done reaches scope, or null when it never
-- does within three years, or when velocity doesn't beat scope growth.
create function private.forecast_finish_period(
  p_done float8, p_scope float8, p_n int, p_velocity float8, p_growth float8, p_period_days int)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_max int := ceil((3 * 365)::float8 / p_period_days)::int;
  v_done float8 := p_done;
  v_scope float8 := p_scope;
begin
  if p_velocity <= p_growth then return null; end if;
  if v_done >= v_scope then return p_n; end if;
  for k in p_n + 1 .. p_n + v_max loop
    v_scope := v_scope + p_growth;
    v_done := v_done + p_velocity;
    if v_done >= v_scope then return k; end if;
  end loop;
  return null;
end;
$$;

-- =====================================================================================
-- C. The engine
-- =====================================================================================
create function private.forecast_engine(
  p_input jsonb,
  p_basis text default 'rolling3',
  p_velocity float8 default null,
  p_scope_growth float8 default null)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_start date := (p_input ->> 'baselineStart')::date;
  v_len int := (p_input ->> 'periodLengthDays')::int;
  v_periods int := (p_input ->> 'baselinePeriods')::int;
  v_bscope float8 := (p_input ->> 'baselineScope')::float8;
  v_plan_v float8 := (p_input ->> 'planVelocity')::float8;
  v_tol int := coalesce((p_input ->> 'ragToleranceDays')::int, 0);
  c float8[] := coalesce((select array_agg(x::float8 order by i)
                          from jsonb_array_elements_text(p_input -> 'completed') with ordinality t(x, i)), '{}');
  sh float8[] := coalesce((select array_agg(x::float8 order by i)
                           from jsonb_array_elements_text(p_input -> 'scopeHistory') with ordinality t(x, i)), '{}');
  n int;
  v_last float8; v_rolling3 float8; v_best float8; v_worst float8; v_plan float8;
  v_growth_ev float8;
  v_velocity float8; v_growth float8;
  v_done_now float8; v_scope_now float8; v_planned_now float8; v_planned_rate float8;
  v_gap float8;
  v_baseline_end date;
  v_recovery int; v_finish int;
  v_done float8;
  v_converging boolean;
  v_remaining int; v_required float8; v_plaus text;
  v_days_vs int;
  v_status text; v_rag text;
  v_worst_p int; v_likely_p int; v_best_p int;
  v_trend float8; v_label text; v_expl text; v_hits int;
  v_hist float8[];
  v_diffs float8[];
  k int;
begin
  if p_basis not in ('last', 'rolling3', 'best', 'worst', 'plan') then
    raise exception 'Unknown forecast basis %', p_basis using errcode = '22023';
  end if;
  if v_start is null or v_len is null or v_len < 1 or v_periods is null or v_periods < 1 or v_bscope is null then
    raise exception 'The forecast needs a baseline start, period length, periods and scope.' using errcode = '22023';
  end if;
  n := cardinality(c);

  -- velocitiesOf
  v_last := coalesce(c[n], 0);
  v_rolling3 := case when n > 0 then private.forecast_round1(
      (select sum(x) from unnest(c[greatest(1, n - 2):n]) x) / least(n, 3)) else 0 end;
  v_best := case when n > 0 then (select max(x) from unnest(c[greatest(1, n - 5):n]) x) else 0 end;
  v_worst := case when n > 0 then (select min(x) from unnest(c[greatest(1, n - 5):n]) x) else 0 end;
  v_plan := coalesce(v_plan_v, v_bscope / v_periods);

  -- scopeGrowthOf: average of the last three period-on-period changes, from the baseline scope.
  v_hist := array[v_bscope] || sh;
  v_diffs := '{}';
  for k in 2 .. cardinality(v_hist) loop
    v_diffs := v_diffs || (v_hist[k] - v_hist[k - 1]);
  end loop;
  v_growth_ev := case when cardinality(v_diffs) > 0 then private.forecast_round1(
      (select sum(x) from unnest(v_diffs[greatest(1, cardinality(v_diffs) - 2):cardinality(v_diffs)]) x)
      / least(cardinality(v_diffs), 3)) else 0 end;

  v_velocity := coalesce(p_velocity, case p_basis when 'last' then v_last when 'rolling3' then v_rolling3
    when 'best' then v_best when 'worst' then v_worst else v_plan end);
  v_growth := coalesce(p_scope_growth, v_growth_ev);
  v_done_now := coalesce((select sum(x) from unnest(c) x), 0);
  v_scope_now := coalesce(sh[cardinality(sh)], v_bscope);
  v_planned_now := least(v_bscope, n * v_bscope / v_periods);
  v_planned_rate := coalesce(v_plan_v, v_bscope / v_periods);
  v_gap := private.forecast_round1(v_planned_now - v_done_now);
  v_baseline_end := v_start + v_periods * v_len;

  -- Recovery: first period end where done catches the baseline plan, before the baseline end.
  v_recovery := case when v_gap <= 0 then n end;
  if v_recovery is null then
    v_done := v_done_now;
    for k in n + 1 .. v_periods loop
      v_done := v_done + v_velocity;
      if v_done >= least(v_bscope, k * v_bscope / v_periods) then
        v_recovery := k;
        exit;
      end if;
    end loop;
  end if;
  v_finish := private.forecast_finish_period(v_done_now, v_scope_now, n, v_velocity, v_growth, v_len);
  v_converging := v_velocity > v_growth;
  v_remaining := v_periods - n;
  v_required := case when v_remaining > 0
    then private.forecast_round1((v_scope_now - v_done_now) / v_remaining + v_growth) end;
  v_plaus := case when v_required is null then 'unrealistic'
                  when v_required <= v_best then 'realistic'
                  when v_required <= v_best * 1.25 then 'stretch'
                  else 'unrealistic' end;
  v_days_vs := case when v_finish is not null then (v_finish - v_periods) * v_len end;

  v_status := case
    when n < 3 then 'insufficient_evidence'
    when not v_converging then 'not_converging'
    when v_gap <= 0 then 'on_track'
    when v_velocity < v_planned_rate then 'slipping'
    when v_recovery is not null then 'recovering'
    else 'recovering_late' end;
  v_rag := case
    when v_status = 'insufficient_evidence' then 'Grey'
    when v_status in ('slipping', 'not_converging') then 'Red'
    when v_status = 'on_track' or (v_days_vs is not null and v_days_vs <= 0) then 'Green'
    when v_status = 'recovering' or (v_days_vs is not null and v_days_vs <= v_tol) then 'Amber'
    else 'Red' end;

  v_worst_p := private.forecast_finish_period(v_done_now, v_scope_now, n, v_worst, v_growth, v_len);
  v_likely_p := private.forecast_finish_period(v_done_now, v_scope_now, n, v_rolling3, v_growth, v_len);
  v_best_p := private.forecast_finish_period(v_done_now, v_scope_now, n, v_best, v_growth, v_len);

  v_trend := v_velocity - v_planned_rate;
  v_label := case p_basis when 'last' then 'last sprint' when 'rolling3' then '3-sprint average'
    when 'best' then 'best of last 6' when 'worst' then 'worst of last 6' else 'recovery plan' end;
  if v_status = 'insufficient_evidence' then
    v_expl := format('Only %s period%s of history so far. Close 3 sprints to unlock forecasting.',
                     n, case when n = 1 then '' else 's' end);
  elsif not v_converging then
    v_expl := format('At %s units per period, delivery is not keeping pace with scope growth of %s per period, so the work never finishes at this rate.',
                     v_velocity, v_growth);
  elsif v_gap <= 0 then
    v_expl := format('Delivery is %s units ahead of the baseline plan at %s of %s units.',
                     abs(v_gap), v_label, v_velocity);
  else
    v_hits := (select count(*) from unnest(c) x where v_required is not null and x >= v_required);
    v_expl := format('At %s of %s units, the gap %s by %s units per period; finishing on time needs %s+ per period, which the team has %s.',
                     v_label, v_velocity, case when v_trend >= 0 then 'narrows' else 'widens' end,
                     abs(private.forecast_round1(v_trend)), coalesce(v_required::text, '—'),
                     case when v_hits = 0 then 'not yet achieved' else format('achieved %s time(s)', v_hits) end);
  end if;

  return jsonb_build_object(
    'periodsClosed', n,
    'doneNow', v_done_now,
    'scopeNow', v_scope_now,
    'plannedNow', private.forecast_round1(v_planned_now),
    'plannedRate', private.forecast_round1(v_planned_rate),
    'gapUnits', v_gap,
    'scopeGrowth', v_growth,
    'velocity', v_velocity,
    'velocities', jsonb_build_object('last', v_last, 'rolling3', v_rolling3, 'best', v_best,
                                     'worst', v_worst, 'plan', v_plan),
    'basis', p_basis,
    'recoveryPeriod', v_recovery,
    'recoveryDate', v_start + v_recovery * v_len,
    'finishPeriod', v_finish,
    'forecastFinishDate', v_start + v_finish * v_len,
    'baselineEndDate', v_baseline_end,
    'daysVsBaseline', v_days_vs,
    'requiredVelocity', v_required,
    'plausibility', v_plaus,
    'converging', v_converging,
    'deliveryStatus', v_status,
    'evidencedRag', v_rag,
    'range', jsonb_build_object('worst', v_start + v_worst_p * v_len,
                                'likely', v_start + v_likely_p * v_len,
                                'best', v_start + v_best_p * v_len),
    'explanation', v_expl);
end;
$$;

-- =====================================================================================
-- D. Input from the stored data (caller's RLS)
-- =====================================================================================
create function private.sprint_forecast_input(p_project uuid, p_periods int default null)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  s public.project_delivery_settings;
  v_today date := (now() at time zone 'Europe/London')::date;
  n int;
  v_completed jsonb;
  v_scope jsonb;
begin
  select * into s from public.project_delivery_settings where project_id = p_project;
  if not found or s.baseline_scope is null or s.baseline_start is null or s.baseline_periods is null then
    return null;
  end if;
  if s.approach <> 'waterfall' and exists (select 1 from public.sprints where project_id = p_project) then
    n := (select count(*) from public.sprints where project_id = p_project and state = 'closed');
  else
    n := greatest(0, floor((v_today - s.baseline_start)::numeric / s.sprint_length_days)::int);
  end if;
  if p_periods is not null then n := least(n, greatest(0, p_periods)); end if;

  with periods as (
    select k, s.baseline_start + k * s.sprint_length_days as period_start,
           s.baseline_start + (k + 1) * s.sprint_length_days as period_end
    from generate_series(0, n - 1) k
  ), items as (
    select w.status,
           (w.created_at at time zone 'Europe/London')::date as created_on,
           (w.deleted_at at time zone 'Europe/London')::date as deleted_on,
           (w.done_at at time zone 'Europe/London')::date as done_on,
           w.deleted_at is null as live,
           private.work_item_units(s.work_unit, w.story_points, w.estimated_effort_hours)::float8 as u
    from public.work_items w
    where w.project_id = p_project and w.status <> 'cancelled'
  ), per as (
    select p.k,
           coalesce(sum(i.u) filter (where i.live and i.status = 'done' and i.done_on is not null
                                       and (p.k = 0 or i.done_on >= p.period_start)
                                       and i.done_on < p.period_end), 0) as completed,
           coalesce(sum(i.u) filter (where i.created_on < p.period_end
                                       and (i.deleted_on is null or i.deleted_on >= p.period_end)), 0) as scope
    from periods p left join items i on true
    group by p.k
  )
  select coalesce(jsonb_agg(completed order by k), '[]'), coalesce(jsonb_agg(scope order by k), '[]')
    into v_completed, v_scope
  from per;

  return jsonb_strip_nulls(jsonb_build_object(
    'baselineStart', s.baseline_start,
    'periodLengthDays', s.sprint_length_days,
    'baselinePeriods', s.baseline_periods,
    'baselineScope', s.baseline_scope::float8,
    'completed', v_completed,
    'scopeHistory', v_scope,
    'planVelocity', s.plan_velocity::float8,
    'ragToleranceDays', s.rag_tolerance_days,
    'workUnit', s.work_unit,
    'approach', s.approach));
end;
$$;

-- =====================================================================================
-- E. Forecast, trend and burn-up
-- =====================================================================================
create function public.get_sprint_forecast(
  p_project uuid,
  p_basis text default 'rolling3',
  p_velocity double precision default null,
  p_scope_growth double precision default null)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_input jsonb;
  f jsonb;
  n int;
  v_start date;
  v_len int;
  v_bscope float8;
  v_periods int;
  v_history jsonb := '[]';
  v_burnup jsonb := '[]';
  v_done float8 := 0;
  v_last int;
  v_step int;
  v_scope_f float8;
  v_worst float8; v_best float8;
  k int;
  h jsonb;
begin
  if not exists (select 1 from public.projects where id = p_project) then return null; end if;
  v_input := private.sprint_forecast_input(p_project);
  if v_input is null then
    return jsonb_build_object('input', null, 'forecast', null, 'history', '[]'::jsonb, 'burnup', '[]'::jsonb);
  end if;
  f := private.forecast_engine(v_input, p_basis, p_velocity, p_scope_growth);
  n := (f ->> 'periodsClosed')::int;
  v_start := (v_input ->> 'baselineStart')::date;
  v_len := (v_input ->> 'periodLengthDays')::int;
  v_bscope := (v_input ->> 'baselineScope')::float8;
  v_periods := (v_input ->> 'baselinePeriods')::int;

  -- The forecast as it stood at the end of each closed period (forecastHistory).
  for k in 1 .. n loop
    h := private.forecast_engine(
      v_input || jsonb_build_object(
        'completed', (select jsonb_agg(x order by i) from jsonb_array_elements(v_input -> 'completed') with ordinality t(x, i) where i <= k),
        'scopeHistory', (select jsonb_agg(x order by i) from jsonb_array_elements(v_input -> 'scopeHistory') with ordinality t(x, i) where i <= k)));
    v_history := v_history || jsonb_build_object(
      'date', v_start + k * v_len, 'finish', h -> 'forecastFinishDate',
      'rag', h -> 'evidencedRag', 'status', h -> 'deliveryStatus');
  end loop;

  -- Burn-up (burnUpSeries): actuals for periods 0..n, then the forecast to the finish.
  for k in 0 .. n loop
    if k > 0 then v_done := v_done + ((v_input -> 'completed') ->> (k - 1))::float8; end if;
    v_burnup := v_burnup || jsonb_build_object(
      'period', k, 'date', v_start + k * v_len,
      'scope', case when k = 0 then v_bscope else ((v_input -> 'scopeHistory') ->> (k - 1))::float8 end,
      'done', v_done,
      'planned', round(least(v_bscope, k * v_bscope / v_periods)::numeric));
  end loop;
  v_last := least(
    floor(greatest(coalesce((f ->> 'finishPeriod')::int, n + 8), v_periods,
                   coalesce((((f -> 'range') ->> 'worst')::date - v_start)::float8 / v_len, 0)))::int + 1,
    n + 40);
  v_worst := ((f -> 'velocities') ->> 'worst')::float8;
  v_best := ((f -> 'velocities') ->> 'best')::float8;
  for k in n .. v_last loop
    v_step := k - n;
    v_scope_f := (f ->> 'scopeNow')::float8 + (f ->> 'scopeGrowth')::float8 * v_step;
    h := jsonb_build_object(
      'forecastScope', round(v_scope_f::numeric),
      'forecast', least(round(((f ->> 'doneNow')::float8 + (f ->> 'velocity')::float8 * v_step)::numeric), round(v_scope_f::numeric)),
      'coneLow', round(least((f ->> 'doneNow')::float8 + v_worst * v_step, v_scope_f)::numeric),
      'coneHigh', round(least((f ->> 'doneNow')::float8 + v_best * v_step, v_scope_f)::numeric));
    if k <= n then
      v_burnup := jsonb_set(v_burnup, array[k::text], (v_burnup -> k) || h);
    else
      v_burnup := v_burnup || (jsonb_build_object(
        'period', k, 'date', v_start + k * v_len,
        'planned', round(least(v_bscope, k * v_bscope / v_periods)::numeric)) || h);
    end if;
  end loop;

  return jsonb_build_object('input', v_input, 'forecast', f, 'history', v_history, 'burnup', v_burnup);
end;
$$;

-- =====================================================================================
-- Working days (F, G)
-- =====================================================================================
create function private.working_days(p_org uuid, p_from date, p_to date)
returns setof date
language sql
stable
set search_path = ''
as $$
  select d::date
  from generate_series(p_from, p_to, interval '1 day') d
  where extract(isodow from d) < 6
    and not exists (select 1 from public.holiday_dates h where h.organisation_id = p_org and h.date = d::date)
  order by 1;
$$;

-- =====================================================================================
-- F. Sprint burndown
-- =====================================================================================
create function public.get_sprint_burndown(p_sprint uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  sp public.sprints;
  v_unit text;
  v_today date := (now() at time zone 'Europe/London')::date;
  v_count int;
  v_committed float8;
  v_all float8;
  v_rows jsonb;
  v_daily float8[];
  v_remaining float8;
  v_rate float8;
  v_days_left int;
  v_land date;
begin
  select * into sp from public.sprints where id = p_sprint;
  if not found then return null; end if;
  v_unit := private.project_work_unit(sp.project_id);
  v_count := (select count(*) from private.working_days(sp.organisation_id, sp.start_date, sp.end_date));
  v_committed := coalesce((select sum(c.units_at_start) from public.sprint_commitments c
                           where c.sprint_id = sp.id and not c.added_after_start), 0);

  with items as (
    -- Items in the sprint now, or committed to it at some point (removed ones count until removed).
    select private.work_item_units(v_unit, w.story_points, w.estimated_effort_hours)::float8 as u,
           case when w.status = 'done' then (w.done_at at time zone 'Europe/London')::date end as done_on,
           coalesce(c.added_after_start, false) as added,
           (c.committed_at at time zone 'Europe/London')::date as committed_on,
           (c.removed_at at time zone 'Europe/London')::date as removed_on
    from public.work_items w
    left join public.sprint_commitments c on c.sprint_id = sp.id and c.work_item_id = w.id
    where w.project_id = sp.project_id and w.deleted_at is null and w.status <> 'cancelled'
      and (w.sprint_id = sp.id or c.work_item_id is not null)
  ), days as (
    select d, (row_number() over (order by d) - 1)::int as idx
    from private.working_days(sp.organisation_id, sp.start_date, sp.end_date) d
  ), per as (
    select days.d, days.idx,
           coalesce(sum(i.u) filter (where (not i.added or i.committed_on <= days.d)
                                       and (i.removed_on is null or i.removed_on > days.d)), 0) as scope,
           coalesce(sum(i.u) filter (where i.done_on <= days.d
                                       and (not i.added or i.committed_on <= days.d)
                                       and (i.removed_on is null or i.removed_on > days.d)), 0) as done_by,
           coalesce(sum(i.u) filter (where i.done_on = days.d), 0) as done_today,
           coalesce(sum(i.u) filter (where i.added and i.committed_on = days.d), 0) as added_today,
           coalesce(sum(i.u), 0) as all_units
    from days left join items i on true
    group by days.d, days.idx
  )
  select
    coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'day', per.d,
      'ideal', private.forecast_round1(
        (case when v_committed > 0 then v_committed else per.all_units end)
        * (1 - per.idx::float8 / greatest(1, v_count - 1))),
      'remaining', case when per.d <= v_today then per.scope - per.done_by end,
      'added', case when per.d <= v_today then nullif(per.added_today, 0) end))
      order by per.d), '[]'),
    array_agg(per.done_today order by per.d) filter (where per.d <= v_today),
    (array_agg(per.scope - per.done_by order by per.d desc) filter (where per.d <= v_today))[1],
    max(per.all_units)
  into v_rows, v_daily, v_remaining, v_all
  from per;
  -- A sprint that hasn't started has no commitments: its plan is everything in it.
  if v_committed = 0 then v_committed := coalesce(v_all, 0); end if;
  v_remaining := coalesce(v_remaining, v_committed);
  v_daily := coalesce(v_daily, '{}');

  -- getSprintForecast: the last three working days' completion rate.
  v_rate := coalesce((select avg(x) from unnest(v_daily[greatest(1, cardinality(v_daily) - 2):cardinality(v_daily)]) x), 0);
  v_days_left := greatest(0, sp.end_date - v_today);
  v_land := case when v_rate > 0 then v_today + ceil(v_remaining / v_rate)::int end;

  return jsonb_build_object(
    'sprintId', sp.id, 'name', sp.name, 'start', sp.start_date, 'end', sp.end_date, 'state', sp.state,
    'committed', v_committed, 'remaining', v_remaining, 'rows', v_rows,
    'forecast', jsonb_build_object(
      'rate', private.forecast_round1(v_rate),
      'daysLeft', v_days_left,
      'projectedRemaining', private.forecast_round1(greatest(0, v_remaining - v_rate * v_days_left)),
      'landDate', v_land,
      'willLand', v_remaining <= 0 or (v_land is not null and v_land <= sp.end_date)));
end;
$$;

-- =====================================================================================
-- G. Long-blocked items
-- =====================================================================================
create function public.get_long_blocked_items(p_project uuid, p_min_days int default 10)
returns table (work_item_id uuid, title text, blocked_since date, working_days int)
language sql
stable
set search_path = ''
as $$
  with blocked as (
    select w.id, w.title, w.organisation_id,
           coalesce((select (e.changed_at at time zone 'Europe/London')::date from public.work_item_events e
                     where e.work_item_id = w.id and e.field = 'status' and e.new_value = 'blocked'
                     order by e.changed_at desc limit 1),
                    (w.created_at at time zone 'Europe/London')::date) as since
    from public.work_items w
    where w.project_id = p_project and w.status = 'blocked' and w.deleted_at is null
  )
  select b.id, b.title, b.since, n.days
  from blocked b
  cross join lateral (select count(*)::int as days
                      from private.working_days(b.organisation_id, b.since,
                                                (now() at time zone 'Europe/London')::date)) n
  where n.days > p_min_days
  order by n.days desc, b.title;
$$;

-- =====================================================================================
-- H. Views
-- =====================================================================================
create view public.v_sprint_velocity with (security_invoker = true) as
select s.organisation_id, s.workspace_id, s.project_id, s.id as sprint_id, s.name,
       s.start_date, s.end_date, s.closed_at,
       s.committed_units, s.completed_units, s.added_units, s.removed_units,
       case when s.committed_units > 0 then round(s.completed_units / s.committed_units, 2) end as say_do_ratio,
       floor(avg(s.completed_units) over (partition by s.project_id order by s.start_date, s.id
                                          rows between 2 preceding and current row) * 10 + 0.5) / 10
         as rolling_average,
       row_number() over (partition by s.project_id order by s.start_date desc, s.id desc) as recency
from public.sprints s
where s.state = 'closed';
comment on view public.v_sprint_velocity is
  'Closed sprints with their totals frozen at close, say / do ratio and the rolling 3-sprint average (3.3). recency 1 = the latest.';

create view public.v_project_cumulative_flow with (security_invoker = true) as
select organisation_id, workspace_id, project_id, snapshot_date, work_unit,
       todo_units, wip_units, done_units, scope_units
from public.sprint_daily_snapshots;
comment on view public.v_project_cumulative_flow is
  'To do, in progress and done per project per day, from the nightly sprint snapshot (3.3).';

-- =====================================================================================
-- Grants
-- =====================================================================================
revoke execute on function private.forecast_round1(float8) from public, anon;
revoke execute on function private.forecast_finish_period(float8, float8, int, float8, float8, int) from public, anon;
revoke execute on function private.forecast_engine(jsonb, text, float8, float8) from public, anon;
revoke execute on function private.sprint_forecast_input(uuid, int) from public, anon;
revoke execute on function private.working_days(uuid, date, date) from public, anon;
grant execute on function private.forecast_round1(float8) to authenticated, service_role;
grant execute on function private.forecast_finish_period(float8, float8, int, float8, float8, int) to authenticated, service_role;
grant execute on function private.forecast_engine(jsonb, text, float8, float8) to authenticated, service_role;
grant execute on function private.sprint_forecast_input(uuid, int) to authenticated, service_role;
grant execute on function private.working_days(uuid, date, date) to authenticated, service_role;

revoke execute on function public.get_sprint_forecast(uuid, text, double precision, double precision) from public, anon;
revoke execute on function public.get_sprint_burndown(uuid) from public, anon;
revoke execute on function public.get_long_blocked_items(uuid, int) from public, anon;
grant execute on function public.get_sprint_forecast(uuid, text, double precision, double precision) to authenticated;
grant execute on function public.get_sprint_burndown(uuid) to authenticated;
grant execute on function public.get_long_blocked_items(uuid, int) to authenticated;

revoke all on public.v_sprint_velocity, public.v_project_cumulative_flow from anon;
grant select on public.v_sprint_velocity, public.v_project_cumulative_flow to authenticated;
