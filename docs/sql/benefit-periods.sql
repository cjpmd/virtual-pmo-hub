-- Benefit target periods roll forward (26/12/2026). PROPOSAL for Chris to review: not applied.
-- When approved, the app change goes live first, then this is run in the Supabase SQL editor.
-- Same SQL as migration 20261226140000_benefit_periods_roll_forward.
--
-- The problem: an organisation gets four quarters when it is created and nothing adds more. Every
-- organisation on production runs out at the end of July or mid-August 2027.
--
-- Decision D1 (recommended: 2): how many years to keep ahead of the current one. 2 means targets can
-- always be set for this year and the next two. It is p_years_ahead below.
--
-- Additive: nothing is dropped or deleted, and no existing period, target or measurement changes.
-- Two views and create_organisation are replaced; one private function and one nightly job are new.
-- Runs as one transaction. On 26/12/2026 v_benefit_period_values and v_benefit_realisation on
-- production were identical to the repo's.
--
-- Known limit: the quarters keep the rhythm they started with. Changing the financial year in
-- Settings doesn't move them, as today.
-- Tests: supabase/tests/benefit_periods.sql.

begin;

-- 1. Planned progress that doesn't depend on how many periods exist.
-- Two rules change; the columns, permissions and every other rule are as before.
--   a. A measure with targets: a period without its own target holds the latest earlier one (it was
--      0), so planned progress stays at 100% after the last target. Before the first target it is
--      still 0.
--   b. A benefit with no targets: an even step over the four periods of the year it starts in
--      (realisation start date, else when it was created) and 100% after that. It was an even step
--      over every period the organisation has, so adding periods would have slowed it down.
-- With one year of periods, as every organisation has today, both give the same figures as now.
create or replace view public.v_benefit_period_values with (security_invoker = true) as
with periods as (
  select bp.*,
    (row_number() over (partition by bp.organisation_id order by bp.start_date) - 1)::integer as idx,
    count(*) over (partition by bp.organisation_id)::integer as n
  from public.benefit_periods bp
),
first_measure as (
  select distinct on (bm.benefit_id) bm.*
  from public.benefit_measures bm
  order by bm.benefit_id, bm.sort_order, bm.created_at, bm.id
),
final_target as (
  select distinct on (t.measure_id) t.measure_id, t.value
  from public.benefit_measure_targets t
  join public.benefit_periods bp on bp.id = t.period_id
  order by t.measure_id, bp.start_date desc
),
target_counts as (
  select t.measure_id, count(*) as n from public.benefit_measure_targets t group by t.measure_id
),
profile as (
  select b.id as benefit_id, b.organisation_id, b.workspace_id,
    pe.id as period_id, pe.label as period_label, pe.start_date, pe.finish_date, pe.idx, pe.n,
    fm.id as measure_id, fm.baseline_value,
    coalesce(ft.value, fm.baseline_value) as final_value,
    coalesce(tc.n, 0) as targets,
    tg.value as target_value,
    -- Counts the targets so far, so each period is grouped with the latest target before it.
    count(tg.value) over (partition by b.id order by pe.idx) as target_group,
    -- The first period of the year (each four periods) the benefit starts in.
    (greatest(count(*) filter (where pe.start_date <= coalesce(b.realisation_start_date, (b.created_at at time zone 'UTC')::date))
      over (partition by b.id) - 1, 0) / 4 * 4)::integer as first_idx
  from public.benefits b
  join periods pe on pe.organisation_id = b.organisation_id
  left join first_measure fm on fm.benefit_id = b.id
  left join final_target ft on ft.measure_id = fm.id
  left join target_counts tc on tc.measure_id = fm.id
  left join public.benefit_measure_targets tg on tg.measure_id = fm.id and tg.period_id = pe.id
),
held as (
  select profile.*, max(target_value) over (partition by benefit_id, target_group) as held_value
  from profile
)
select
  h.benefit_id,
  h.organisation_id,
  h.workspace_id,
  h.period_id,
  h.period_label,
  h.start_date,
  h.finish_date,
  h.idx,
  h.n,
  case
    when h.measure_id is null or h.targets = 0
      then private.clamp((h.idx - h.first_idx + 1)::numeric / least(4, h.n - h.first_idx), 0, 1)
    when h.held_value is null then 0
    when h.final_value - h.baseline_value = 0 then 0
    else private.clamp((h.held_value - h.baseline_value) / (h.final_value - h.baseline_value), 0, 1)
  end as planned_fraction,
  case
    when h.measure_id is null or rec.actual_value is null then null
    when h.final_value - h.baseline_value = 0 then 0
    else private.clamp((rec.actual_value - h.baseline_value) / (h.final_value - h.baseline_value), 0, 1.35)
  end as actual_fraction,
  h.target_value,
  rec.actual_value
from held h
left join lateral (
  -- Validated evidence counts first, then the latest submission; queried records never count.
  select r.actual_value from public.benefit_measurements r
  where r.measure_id = h.measure_id and r.period_id = h.period_id and r.status <> 'queried'
  order by (r.status = 'validated') desc, r.submitted_date desc nulls last, r.created_at desc, r.id desc
  limit 1
) rec on true;

-- The summary looked each benefit up in the whole list five times, which gets slow with more
-- periods. It now reads the list once. Same columns and same results.
create or replace view public.v_benefit_realisation with (security_invoker = true) as
with base as (
  select b.*, private.org_today(b.organisation_id) as today, o.settings
  from public.benefits b
  join public.organisations o on o.id = b.organisation_id
),
pv as (
  select v.*, base.today,
    (v.start_date <= base.today and v.finish_date >= base.today) as is_current
  from public.v_benefit_period_values v join base on base.id = v.benefit_id
),
cur as (
  select pv.benefit_id,
    coalesce(min(pv.idx) filter (where pv.is_current), max(pv.n) - 1) as current_idx
  from pv group by pv.benefit_id
),
calc as (
  select
    base.id as benefit_id,
    -- latest evidenced fraction overall (realisation)
    (array_agg(pv.actual_fraction order by pv.idx desc) filter (where pv.actual_fraction is not null))[1] as latest_actual,
    -- latest evidenced fraction up to the current period (variance)
    coalesce((array_agg(pv.actual_fraction order by pv.idx desc)
      filter (where pv.actual_fraction is not null and pv.idx <= cur.current_idx))[1], 0) as achieved,
    coalesce(max(pv.planned_fraction) filter (where pv.idx = cur.current_idx - 1), 0) as previous_planned,
    coalesce(max(pv.planned_fraction) filter (where pv.idx = cur.current_idx), 0) as current_planned,
    max(private.clamp((pv.today - pv.start_date)::numeric / greatest(1, pv.finish_date - pv.start_date), 0, 1))
      filter (where pv.idx = cur.current_idx) as elapsed
  from base
  left join cur on cur.benefit_id = base.id
  left join pv on pv.benefit_id = base.id
  group by base.id
),
flags as (
  select
    base.id as benefit_id,
    exists (select 1 from public.benefit_measures m where m.benefit_id = base.id and m.next_due_date < base.today) as measurement_overdue,
    (select min(m.next_due_date) from public.benefit_measures m where m.benefit_id = base.id) as next_measurement_due,
    (select coalesce(sum(bp.attribution_percent), 0) from public.benefit_projects bp where bp.benefit_id = base.id) as attribution_total,
    not (
      (base.status <> 'identified' and (base.owner_id is null or not base.eligibility_confirmed))
      or (base.status in ('planned', 'in_realisation', 'realised', 'partially_realised', 'not_realised', 'closed')
          and not exists (select 1 from public.benefit_measures m where m.benefit_id = base.id and m.baseline_date is not null
                          and exists (select 1 from public.benefit_measure_targets t where t.measure_id = m.id)))
      or (base.status in ('realised', 'partially_realised')
          and not exists (select 1 from public.benefit_reviews r where r.benefit_id = base.id and r.type = 'post_implementation'))
    ) as lifecycle_valid
  from base
)
select
  base.id as benefit_id,
  base.organisation_id,
  base.workspace_id,
  base.portfolio_id,
  base.programme_id,
  private.js_round(base.planned_total_value * coalesce(calc.latest_actual, 0)) as realised_value,
  case when abs(base.planned_total_value) = 0 then 0
       else least(135, private.js_round(abs(private.js_round(base.planned_total_value * coalesce(calc.latest_actual, 0))) / abs(base.planned_total_value) * 100))
  end::integer as realised_percent,
  (calc.previous_planned + (calc.current_planned - calc.previous_planned) * coalesce(calc.elapsed, 1)) as expected_fraction,
  calc.achieved as achieved_fraction,
  private.js_round((calc.achieved - (calc.previous_planned + (calc.current_planned - calc.previous_planned) * coalesce(calc.elapsed, 1))) * 100)::integer as variance_percent,
  (private.js_round((calc.achieved - (calc.previous_planned + (calc.current_planned - calc.previous_planned) * coalesce(calc.elapsed, 1))) * 100)
    < -private.health_threshold(base.settings, 'benefitBehindProfilePercent')) as behind_profile,
  flags.measurement_overdue,
  flags.next_measurement_due,
  flags.lifecycle_valid,
  flags.attribution_total,
  (flags.attribution_total > 100) as attribution_warning,
  case
    when base.confidence = 'low'
      or private.js_round((calc.achieved - (calc.previous_planned + (calc.current_planned - calc.previous_planned) * coalesce(calc.elapsed, 1))) * 100)
         < -private.health_threshold(base.settings, 'benefitBehindProfilePercent') then 'red'::public.health
    when flags.measurement_overdue or not flags.lifecycle_valid then 'amber'::public.health
    else 'green'::public.health
  end as health
from base
join calc on calc.benefit_id = base.id
join flags on flags.benefit_id = base.id;

-- 2. Keep periods for this year and the next p_years_ahead.
-- Continues the organisation's own quarters from the day after the last one, so there is never a
-- gap or an overlap, and existing periods, targets and measurements aren't touched. An organisation
-- with no periods is left alone. Safe to run any number of times.
create or replace function private.extend_benefit_periods(p_org uuid default null, p_years_ahead integer default 2)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_org record;
  v_until date;
  v_base date;
  v_start date;
  v_step integer;
  v_quarter integer;
  v_last_month date;
  v_added integer := 0;
begin
  for v_org in
    select bp.organisation_id as id, min(bp.start_date) as first_start, max(bp.finish_date) as last_finish
    from public.benefit_periods bp
    where p_org is null or bp.organisation_id = p_org
    group by bp.organisation_id
  loop
    -- Whole years from the first period: the year holding today, then p_years_ahead more.
    v_until := (v_org.first_start + make_interval(years =>
      greatest(extract(year from age(private.org_today(v_org.id), v_org.first_start))::integer, 0)
      + 1 + p_years_ahead))::date;
    v_base := v_org.last_finish + 1;
    v_start := v_base;
    v_step := 0;
    -- Each start is counted from v_base, so quarters starting on the 29th to 31st don't drift; a
    -- few days left over at the end of the last year don't make another quarter.
    while v_start < v_until - 45 loop
      v_step := v_step + 1;
      v_quarter := (((extract(year from v_start) - extract(year from v_org.first_start)) * 12
                     + extract(month from v_start) - extract(month from v_org.first_start))::integer / 3) % 4 + 1;
      v_last_month := (date_trunc('month', v_start) + interval '2 months')::date;
      insert into public.benefit_periods (organisation_id, label, start_date, finish_date)
      values (v_org.id,
              format('Q%s %s–%s', v_quarter,
                case when extract(year from v_start) = extract(year from v_last_month)
                     then to_char(v_start, 'FMMon') else to_char(v_start, 'FMMon YYYY') end,
                to_char(v_last_month, 'FMMon YYYY')),
              v_start, (v_base + make_interval(months => v_step * 3) - interval '1 day')::date)
      on conflict (organisation_id, label) do nothing;
      if found then v_added := v_added + 1; end if;
      v_start := (v_base + make_interval(months => v_step * 3))::date;
    end loop;
  end loop;
  return v_added;
end;
$function$;
revoke execute on function private.extend_benefit_periods(uuid, integer) from public, anon, authenticated;

-- 3. New organisations get the same three years from the start. One line is added, after
--    seed_org_defaults; the rest of create_organisation is unchanged.
CREATE OR REPLACE FUNCTION public.create_organisation(p_name text, p_sector text, p_slug text DEFAULT NULL::text, p_region text DEFAULT 'uk'::text, p_currency text DEFAULT 'GBP'::text, p_fy_start_month integer DEFAULT NULL::integer, p_workspace_name text DEFAULT 'Main workspace'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid;
  v_ws uuid;
  v_slug text;
  v_fy integer;
begin
  if v_uid is null then
    raise exception 'Sign in to create an organisation' using errcode = '42501';
  end if;
  if coalesce(btrim(p_name), '') = '' then
    raise exception 'Organisation name is required' using errcode = '22023';
  end if;
  if p_sector is null or p_sector not in ('university', 'public_sector', 'general') then
    raise exception 'Choose University, Public sector or General' using errcode = '22023';
  end if;
  v_fy := coalesce(p_fy_start_month, case p_sector when 'public_sector' then 4 when 'general' then 1 else 8 end);
  if v_fy not between 1 and 12 then
    raise exception 'Financial year start month must be 1-12' using errcode = '22023';
  end if;
  v_slug := coalesce(nullif(btrim(p_slug), ''), trim(both '-' from regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g')));
  v_slug := left(v_slug, 50);
  if exists (select 1 from public.organisations o where o.slug = v_slug) then
    v_slug := left(v_slug, 44) || '-' || substr(md5(random()::text), 1, 5);
  end if;

  insert into public.organisations (name, short_name, slug, region, settings, created_by)
  values (btrim(p_name), btrim(p_name), v_slug, p_region,
          jsonb_set(jsonb_set(private.sector_org_settings(p_sector), '{regional,baseCurrency}', to_jsonb(upper(p_currency))),
                    '{regional,financialYearStartMonth}', to_jsonb(v_fy)),
          v_uid)
  returning id into v_org;
  insert into public.organisation_subscriptions (organisation_id, plan, trial_ends_at)
  values (v_org, 'trial', now() + interval '14 days');
  insert into public.organisation_members (organisation_id, profile_id, role, created_by) values (v_org, v_uid, 'admin', v_uid);
  insert into public.workspaces (organisation_id, name, created_by) values (v_org, coalesce(nullif(btrim(p_workspace_name), ''), 'Main workspace'), v_uid)
  returning id into v_ws;
  insert into public.workspace_members (workspace_id, profile_id, organisation_id, role, created_by) values (v_ws, v_uid, v_org, 'admin', v_uid);
  perform private.seed_org_defaults(v_org);
  perform private.extend_benefit_periods(v_org);
  update public.profiles set last_organisation_id = v_org where id = v_uid;
  return v_org;
end;
$function$;

-- 4. Every night at 03:20 UTC. It adds rows only when a new year has begun.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vpmo-extend-benefit-periods', '20 3 * * *', 'select private.extend_benefit_periods()');
  end if;
end $$;

-- 5. Existing organisations now.
select private.extend_benefit_periods();

insert into supabase_migrations.schema_migrations (version, name)
values ('20261226140000', 'benefit_periods_roll_forward') on conflict (version) do nothing;

commit;

-- Check: every organisation should show 12 periods, ending in 2029.
select o.name, count(*) as periods, max(p.finish_date) as last_day
from public.organisations o join public.benefit_periods p on p.organisation_id = o.id
group by o.name order by o.name;
