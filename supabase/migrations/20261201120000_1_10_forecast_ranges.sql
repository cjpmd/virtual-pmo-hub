-- Build plan 1.10 follow-up: forecast ranges for the overview charts, in the database.
--
-- Replaces two browser calculations (backlog item "Milestone delivery profile 'Forecast range' is
-- worked out in the browser"): getDeliveryCurve's fixed 90%-104% band and deliveryProfile's
-- average-slip band. One method for every chart, the project page's:
--   upper (forecast_high): every open item lands on its forecast date;
--   lower (forecast_low):  every open item lands late by its project's average slip, at least 7
--                          days. Average slip = mean of max(0, slip) over the project's delivered
--                          milestones (v_milestones.slip_days), as scheduleStats works it out.
-- Spend shifts each future month's forecast amount by the same slip (the amount is spread evenly
-- over its month, so a shift of a few days moves only part of it into the next month).
--
-- Series (each per future month, after the organisation's current month, to p_to_month):
--   milestones    signed off (actual date) or landing, of those baselined in the plan period
--   tasks         done, or open and landing by finish date, of those due in the plan period
--   spend         actuals so far plus the forecast landing, of the plan's budget
--   capabilities  accepted, or landing by forecast (else target) date, of those due this FY
--                 (portfolio only; slip = the scope's average over all its projects)
--   outcomes      achieved, or landing by target date, of those due this FY (portfolio only)
-- Plan period: p_scope 'fy' = the organisation's current financial year (the portfolio chart);
-- 'life' = everything, whatever its date (the project chart and both delivery profiles).
-- Benefits realised is value against a profile, not dated items, so it has no range.
--
-- Rows carry the counts (count_low, count_high, total) for the delivery profiles, and the
-- percentages (forecast_low, forecast_high, % of total, capped at 100) for the progress chart.
--
-- Security: SECURITY INVOKER, so every read goes through the caller's RLS, as the chart's own
-- reads do today (v_milestones, v_work_items, financial_values, v_project_financials,
-- capabilities, outcomes). A caller outside p_org sees no rows and gets none back.
-- private.org_today and private.fy_start are already executable by authenticated.
--
-- Not applied to production: Chris runs it in the SQL editor. No destructive statements.

create or replace function public.get_forecast_ranges(
  p_org uuid,
  p_project_ids uuid[],
  p_to_month date,
  p_scope text default 'fy',
  p_programme_ids uuid[] default null
)
returns table (
  series text,
  period_month date,
  forecast_low numeric,
  forecast_high numeric,
  count_low numeric,
  count_high numeric,
  total numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with
  params as (
    select
      d.today,
      date_trunc('month', d.today)::date as this_month,
      private.fy_start(o.settings, d.today) as fy_first,
      (private.fy_start(o.settings, d.today) + interval '1 year')::date as fy_end,
      p_scope = 'life' as whole_life
    from public.organisations o
    cross join lateral (select private.org_today(o.id) as today) d
    where o.id = p_org and p_scope in ('fy', 'life')
  ),
  -- Future months: after the current month, up to p_to_month (at most 10 years).
  periods as (
    select m::date as period_month, (m + interval '1 month')::date as period_end
    from params pa
    cross join generate_series(
      pa.this_month + interval '1 month',
      least(date_trunc('month', p_to_month), pa.this_month + interval '120 months'),
      interval '1 month') m
  ),
  -- Each project's average slip over its delivered milestones (on time counts as 0), at least 7.
  slip as (
    select pr.id as project_id,
      greatest(7, round(coalesce(avg(greatest(0, m.slip_days)) filter (where m.actual_date is not null), 0)))::integer as days
    from public.projects pr
    left join public.v_milestones m on m.project_id = pr.id
    where pr.organisation_id = p_org and pr.id = any (p_project_ids)
    group by pr.id
  ),
  scope_slip as (
    select greatest(7, round(coalesce(avg(greatest(0, m.slip_days)), 0)))::integer as days
    from public.v_milestones m
    where m.organisation_id = p_org and m.project_id = any (p_project_ids) and m.actual_date is not null
  ),
  -- Dated items: done (counted from now on), else landing on `due` (+ slip for the lower edge).
  items as (
    -- Milestones baselined in the plan period.
    select 'milestones'::text as series, m.actual_date is not null as done,
      m.forecast_date as due, s.days as slip_days
    from public.v_milestones m
    join slip s on s.project_id = m.project_id
    cross join params pa
    where m.organisation_id = p_org and m.baseline_date is not null
      and (pa.whole_life or (m.baseline_date >= pa.fy_first and m.baseline_date < pa.fy_end))
    union all
    -- Tasks due in the plan period (cancelled ones never count).
    select 'tasks', w.status = 'done', w.finish_date, s.days
    from public.v_work_items w
    join slip s on s.project_id = w.project_id
    cross join params pa
    where w.organisation_id = p_org and w.finish_date is not null
      and w.status is distinct from 'cancelled'
      and (pa.whole_life or (w.finish_date >= pa.fy_first and w.finish_date < pa.fy_end))
    union all
    -- Capabilities due this financial year (portfolio chart only).
    select 'capabilities', c.status = 'accepted', coalesce(c.forecast_date, c.target_date),
      (select days from scope_slip)
    from public.capabilities c
    cross join params pa
    where not pa.whole_life and c.organisation_id = p_org and c.archived_at is null
      and (p_programme_ids is null or c.programme_id = any (p_programme_ids))
      and c.target_date >= pa.fy_first and c.target_date < pa.fy_end
    union all
    -- Outcomes due this financial year (portfolio chart only).
    select 'outcomes', oc.status = 'achieved', oc.target_date, (select days from scope_slip)
    from public.outcomes oc
    cross join params pa
    where not pa.whole_life and oc.organisation_id = p_org
      and (p_programme_ids is null or oc.programme_id = any (p_programme_ids))
      and oc.target_date >= pa.fy_first and oc.target_date < pa.fy_end
  ),
  item_counts as (
    select i.series, p.period_month,
      count(*) filter (where i.done or (i.due is not null and i.due + i.slip_days < p.period_end))::numeric as count_low,
      count(*) filter (where i.done or (i.due is not null and i.due < p.period_end))::numeric as count_high,
      count(*)::numeric as total
    from items i
    cross join periods p
    group by i.series, p.period_month
  ),
  -- Spend: per project, the plan's budget, actuals so far and each future month's forecast.
  money as (
    select fv.project_id, date_trunc('month', fv.period_month)::date as month, fv.kind, sum(fv.amount) as amount
    from public.financial_values fv
    where fv.organisation_id = p_org and fv.project_id = any (p_project_ids)
    group by 1, 2, 3
  ),
  spend_base as (
    -- fy: the year's budget profile; life: each project's approved budget (v_project_financials).
    select case when pa.whole_life
        then (select coalesce(sum(f.budget), 0) from public.v_project_financials f
              where f.organisation_id = p_org and f.project_id = any (p_project_ids))
        else (select coalesce(sum(mo.amount), 0) from money mo
              where mo.kind = 'budget' and mo.month >= pa.fy_first and mo.month < pa.fy_end)
      end as budget,
      case when pa.whole_life
        -- Actuals for closed months only, as v_project_financials counts spent to date.
        then (select coalesce(sum(mo.amount), 0) from money mo
              join public.v_project_financials f on f.project_id = mo.project_id
              where mo.kind = 'actual' and f.actuals_through is not null
                and mo.month <= date_trunc('month', f.actuals_through))
        else (select coalesce(sum(mo.amount), 0) from money mo
              where mo.kind = 'actual' and mo.month >= pa.fy_first and mo.month <= pa.this_month)
      end as spent
    from params pa
  ),
  spend_ahead as (
    select mo.month, mo.amount, s.days as slip_days,
      ((mo.month + interval '1 month')::date - mo.month) as month_days
    from money mo
    join slip s on s.project_id = mo.project_id
    cross join params pa
    where mo.kind = 'forecast' and mo.month > pa.this_month
      and (pa.whole_life or mo.month < pa.fy_end)
  ),
  spend_counts as (
    select 'spend'::text as series, p.period_month,
      sb.spent + coalesce(sum(sa.amount * least(1, greatest(0,
        (p.period_end - (sa.month + sa.slip_days))::numeric / sa.month_days))), 0) as count_low,
      sb.spent + coalesce(sum(sa.amount * least(1, greatest(0,
        (p.period_end - sa.month)::numeric / sa.month_days))), 0) as count_high,
      sb.budget as total
    from periods p
    cross join spend_base sb
    left join spend_ahead sa on true
    where sb.budget > 0
    group by p.period_month, sb.spent, sb.budget
  ),
  combined as (
    select * from item_counts
    union all
    select * from spend_counts
  )
  select c.series, c.period_month,
    least(100, round(100 * c.count_low / c.total, 1)) as forecast_low,
    least(100, round(100 * c.count_high / c.total, 1)) as forecast_high,
    round(c.count_low, 2), round(c.count_high, 2), round(c.total, 2)
  from combined c
  where c.total > 0
  order by c.series, c.period_month;
$$;

comment on function public.get_forecast_ranges(uuid, uuid[], date, text, uuid[]) is
  'Overview forecast ranges per future month (build plan 1.10): upper = open items land on their forecast dates, lower = late by the project''s average slip (min 7 days). Runs as the caller, under RLS.';

revoke all on function public.get_forecast_ranges(uuid, uuid[], date, text, uuid[]) from public, anon;
grant execute on function public.get_forecast_ranges(uuid, uuid[], date, text, uuid[]) to authenticated, service_role;
