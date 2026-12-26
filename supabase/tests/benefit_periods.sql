-- Benefit periods roll forward (docs/sql/benefit-periods.sql). Needs a migrated database; everything
-- is rolled back. Run: psql -v ON_ERROR_STOP=1 -f supabase/tests/benefit_periods.sql
begin;
create function pg_temp.ok(cond boolean, what text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', what; end if; raise notice 'ok: %', what; end $$;

insert into auth.users (id, email, email_confirmed_at) values ('bbbbbbbb-0000-4000-8000-000000000001', 'periods@test.local', now());
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
create temp table t as select public.create_organisation(p_name => 'Periods test', p_sector => 'university', p_fy_start_month => 8) as org;
reset role;
select set_config('request.jwt.claims', '', true);

create temp view p as select bp.* from public.benefit_periods bp join t on t.org = bp.organisation_id;
select pg_temp.ok((select count(*) from p) = 12, 'a new organisation starts with three years');
select pg_temp.ok((select bool_and(gap is null or gap = 1) from (select start_date - lag(finish_date) over (order by start_date) gap from p) x), 'no gaps or overlaps');
select pg_temp.ok((select bool_and(label like 'Q' || (((rn - 1) % 4) + 1) || ' %') from (select label, row_number() over (order by start_date) rn from p) x), 'quarters are numbered in order');
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 0, 'running it again adds nothing');

-- Next year: one more year, once.
select set_config('vpmo.today', ((select min(start_date) from p) + interval '1 year')::date::text, true);
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 4, 'a new year adds four');
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 0, 'and only once');
select set_config('vpmo.today', ((select min(start_date) from p) + interval '1 year' - interval '1 day')::date::text, true);
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 0, 'the last day of a year adds nothing');
select set_config('vpmo.today', '', true);

-- Quarters starting mid-month and at a month end.
update public.benefit_periods set start_date = start_date + 14, finish_date = finish_date + 14 where organisation_id = (select org from t);
delete from public.benefit_periods where organisation_id = (select org from t) and id not in (select id from p order by start_date limit 4);
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 8 and (select bool_and(extract(day from start_date) = 15) from p), 'mid-month quarters keep their day');
select pg_temp.ok((select label from p order by start_date offset 4 limit 1) ~ '^Q1 Aug–Oct 20\d\d$', 'and their month names');
delete from public.benefit_periods where organisation_id = (select org from t);
insert into public.benefit_periods (organisation_id, label, start_date, finish_date) select org, v.* from t, (values
  ('Q1', date '2026-10-31', date '2027-01-30'), ('Q2', '2027-01-31', '2027-04-29'), ('Q3', '2027-04-30', '2027-07-30'), ('Q4', '2027-07-31', '2027-10-30')) v;
select set_config('vpmo.today', '2026-12-26', true);
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 8, 'month-end quarters make no extra one');
select pg_temp.ok((select bool_and(gap is null or gap = 1) from (select start_date - lag(finish_date) over (order by start_date) gap from p) x), 'and leave no gaps');
delete from public.benefit_periods where organisation_id = (select org from t);
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 0, 'an organisation with no periods is left alone');

-- Planned progress: one year of periods, then three.
insert into public.benefit_periods (organisation_id, label, start_date, finish_date)
select org, 'P' || i, (date '2026-08-01' + make_interval(months => 3 * i))::date, (date '2026-08-01' + make_interval(months => 3 * i + 3) - interval '1 day')::date
from t, generate_series(0, 3) i;
create temp table b (kind text, id uuid);
insert into public.portfolios (organisation_id, workspace_id, name) select t.org, w.id, 'Periods' from t join public.workspaces w on w.organisation_id = t.org;
create function pg_temp.benefit(k text, started date) returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into public.benefits (organisation_id, workspace_id, portfolio_id, title, classification, category_id, ref, realisation_start_date, created_at, planned_total_value)
  select t.org, w.id, f.id, k, 'cash_releasing', (select l.id from public.lookup_values l where l.organisation_id = t.org and l.list_key = 'benefit_category' limit 1), 'BP-' || k, started, '2026-09-10', 1000 from t join public.workspaces w on w.organisation_id = t.org join public.portfolios f on f.workspace_id = w.id returning benefits.id into v;
  insert into b values (k, v); return v;
end $$;
select pg_temp.benefit('none', null), pg_temp.benefit('later', '2027-09-01'), pg_temp.benefit('full', null), pg_temp.benefit('gap', null);
insert into public.benefit_measures (organisation_id, workspace_id, benefit_id, name, baseline_value)
select x.organisation_id, x.workspace_id, x.id, 'm', 20 from public.benefits x join b on b.id = x.id where b.kind in ('full', 'gap');
insert into public.benefit_measure_targets (organisation_id, workspace_id, measure_id, period_id, value)
select m.organisation_id, m.workspace_id, m.id, p.id, 20 - 4 * r.n
from public.benefit_measures m join b on b.id = m.benefit_id
join (select id, row_number() over (order by start_date) n from p) r on (b.kind = 'full' or r.n in (2, 4)) join p on p.id = r.id;
create function pg_temp.planned(k text) returns text language sql as $$
  select string_agg(round(v.planned_fraction, 2)::text, ' ' order by v.idx) from public.v_benefit_period_values v join b on b.id = v.benefit_id where b.kind = k $$;
create temp table r1 as select r.* from public.v_benefit_realisation r join b on b.id = r.benefit_id where b.kind <> 'later';
select pg_temp.ok(pg_temp.planned('none') = '0.25 0.50 0.75 1.00' and pg_temp.planned('full') = '0.25 0.50 0.75 1.00', 'one year of periods: as before');
select pg_temp.ok(private.extend_benefit_periods((select org from t)) = 8, 'two years added');
select pg_temp.ok(pg_temp.planned('none') = '0.25 0.50 0.75 1.00 1.00 1.00 1.00 1.00 1.00 1.00 1.00 1.00', 'no targets: the pace does not change');
select pg_temp.ok(pg_temp.planned('later') = '0.00 0.00 0.00 0.00 0.25 0.50 0.75 1.00 1.00 1.00 1.00 1.00', 'no targets, starting next year: planned over that year');
select pg_temp.ok(pg_temp.planned('full') = '0.25 0.50 0.75 1.00 1.00 1.00 1.00 1.00 1.00 1.00 1.00 1.00', 'after the last target planned stays at 100%');
select pg_temp.ok(pg_temp.planned('gap') = '0.00 0.50 0.50 1.00 1.00 1.00 1.00 1.00 1.00 1.00 1.00 1.00', 'a missing target holds the one before');
select pg_temp.ok(not exists (select * from r1 except select r.* from public.v_benefit_realisation r join b on b.id = r.benefit_id where b.kind <> 'later'), 'health, realised value and variance are unchanged by adding periods');

select pg_temp.ok(not has_function_privilege('authenticated', 'private.extend_benefit_periods(uuid,integer)', 'execute')
  and not has_function_privilege('anon', 'private.extend_benefit_periods(uuid,integer)', 'execute'), 'closed to users');
rollback;
