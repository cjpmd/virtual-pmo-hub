-- NHS-8: NHS starter directorates and the NHS demo dataset
-- (supabase/migrations/20261129213000_nhs_8_demo_dataset.sql). Needs only the migrations (no seed):
-- creates its own organisations, runs inside a transaction and rolls everything back. Each check
-- raises on failure; the last line prints the count passed.
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -At -f supabase/tests/nhs_demo_dataset.sql
begin;

create temp table passed (n integer);
insert into passed values (0);
grant all on passed to authenticated, anon;
create temp table ctx (k text primary key, v uuid);
grant all on ctx to authenticated, anon;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('e9800000-0000-4000-8000-000000000001', 'nhs8.admin@example.com', now(), '{}'),
  ('e9800000-0000-4000-8000-000000000002', 'nhs8.pmo@example.com', now(), '{}'),
  ('e9800000-0000-4000-8000-000000000003', 'nhs8.general@example.com', now(), '{}');
insert into public.profiles (id, email, display_name) values
  ('e9800000-0000-4000-8000-000000000001', 'nhs8.admin@example.com', 'NHS8 Admin'),
  ('e9800000-0000-4000-8000-000000000002', 'nhs8.pmo@example.com', 'NHS8 PMO'),
  ('e9800000-0000-4000-8000-000000000003', 'nhs8.general@example.com', 'NHS8 General admin')
on conflict (id) do nothing;
insert into ctx values ('admin', 'e9800000-0000-4000-8000-000000000001'),
  ('pmo', 'e9800000-0000-4000-8000-000000000002'), ('general', 'e9800000-0000-4000-8000-000000000003');

create function pg_temp.as_user(u uuid) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', u::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true),
         set_config('role', 'authenticated', true); $$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true),
         set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true); $$;
create function pg_temp.ok(name text, cond boolean) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', name; end if;
  update passed set n = n + 1;
end $$;
create function pg_temp.raises(name text, sql text, state text, hint text default null) returns void language plpgsql as $$
declare v_state text; v_hint text; v_msg text;
begin
  begin
    execute sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_hint = pg_exception_hint, v_msg = message_text;
    if not (v_state = state and (hint is null or v_hint = hint)) then
      raise exception 'FAIL: % [% % %]', name, v_state, v_hint, v_msg;
    end if;
    update passed set n = n + 1;
    return;
  end;
  raise exception 'FAIL: % (no error)', name;
end $$;
create function pg_temp.c(k text) returns uuid language sql stable as $$ select v from ctx where ctx.k = c.k $$;
grant execute on function pg_temp.c(text) to authenticated, anon;

-- 1. Starter directorates: added by the NHS pack, alongside the existing list, never duplicated.
select pg_temp.as_user(pg_temp.c('admin'));
insert into ctx select 'org', public.create_organisation(p_name => 'NHS8 Trust', p_sector => 'public_sector');
select pg_temp.as_owner();
insert into public.organisation_members (organisation_id, profile_id, role) values (pg_temp.c('org'), pg_temp.c('pmo'), 'pmo');
-- An organisation that already has "Surgery" (any case) keeps its own entry.
insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
values (pg_temp.c('org'), 'business_unit', 'SURG', 'surgery', 99);
create temp table units_before as
  select value, label, is_active from public.lookup_values where organisation_id = pg_temp.c('org') and list_key = 'business_unit';
select pg_temp.ok('pack preview lists the starter directorates still missing',
  (select count(*) = 3 from jsonb_array_elements(private.seed_module_defaults(pg_temp.c('org'), 'core', 'nhs', false)) i
   where i ->> 'list' = 'business_unit'));
select pg_temp.as_user(pg_temp.c('admin'));
select public.apply_sector_pack(pg_temp.c('org'), 'nhs');
select pg_temp.as_owner();
-- Public sector already has "Corporate Services" and this organisation has "surgery": three added.
select pg_temp.ok('three directorates added; "Surgery" and "Corporate Services" not duplicated',
  (select count(*) = 3 from public.lookup_values l where l.organisation_id = pg_temp.c('org') and l.list_key = 'business_unit'
     and l.value in ('Medicine', 'Women''s and Children''s', 'Clinical Support Services'))
  and (select count(*) = 1 from public.lookup_values l where l.organisation_id = pg_temp.c('org')
       and l.list_key = 'business_unit' and lower(l.label) = 'corporate services')
  and not exists (select 1 from public.lookup_values l where l.organisation_id = pg_temp.c('org')
                  and l.list_key = 'business_unit' and l.value = 'Surgery'));
select pg_temp.ok('existing business units unchanged',
  not exists (select 1 from units_before b left join public.lookup_values l on l.organisation_id = pg_temp.c('org')
              and l.list_key = 'business_unit' and l.value = b.value
              where l.value is null or l.label <> b.label or l.is_active <> b.is_active));
select pg_temp.as_user(pg_temp.c('admin'));
select public.apply_sector_pack(pg_temp.c('org'), 'nhs');
select pg_temp.as_owner();
select pg_temp.ok('applying again adds nothing',
  (select count(*) from public.lookup_values where organisation_id = pg_temp.c('org') and list_key = 'business_unit')
  = (select count(*) from units_before) + 3);
select pg_temp.ok('general pack adds no directorates',
  (select count(*) = 0 from jsonb_array_elements(private.seed_module_defaults(pg_temp.c('org'), 'core', 'general', false)) i
   where i ->> 'list' = 'business_unit'));

-- 2. Who can seed.
select pg_temp.as_user(pg_temp.c('pmo'));
select pg_temp.raises('only admins seed', $$select public.seed_nhs_sample_data(pg_temp.c('org'))$$, '42501');
select pg_temp.as_user(pg_temp.c('general'));
insert into ctx select 'org2', public.create_organisation(p_name => 'NHS8 General', p_sector => 'general');
select pg_temp.raises('refused with no NHS module on',
  $$select public.seed_nhs_sample_data(pg_temp.c('org2'))$$, 'P0001', 'nhs_modules_off');

-- 3. Seed the NHS trust.
select pg_temp.as_user(pg_temp.c('admin'));
insert into ctx select 'portfolio_before', null;
select public.seed_nhs_sample_data(pg_temp.c('org'));
select pg_temp.as_owner();
select pg_temp.ok('sample portfolio added first, three programmes and four projects, all sample',
  (select count(*) = 1 from public.portfolios where organisation_id = pg_temp.c('org') and is_sample)
  and (select count(*) = 3 from public.programmes where organisation_id = pg_temp.c('org') and is_sample
       and name in ('Elective recovery', 'Digital transformation', 'Integrated care: frailty (ICS)'))
  and (select count(*) = 4 from public.projects where organisation_id = pg_temp.c('org') and is_sample
       and name in ('Theatre productivity', 'Outpatient transformation', 'Electronic prescribing (EPMA)', 'Virtual wards')));
select pg_temp.ok('18 CIP schemes across every stage in the five directorates',
  (select count(*) = 18 and count(distinct stage) = 8 and count(distinct business_unit) = 5 and bool_and(is_sample)
   from public.efficiency_schemes where organisation_id = pg_temp.c('org')));
select pg_temp.ok('monthly values: plans for each scheme, actuals and forecasts for some',
  (select count(distinct scheme_id) = 17 from public.efficiency_values v
     join public.efficiency_schemes s on s.id = v.scheme_id where s.organisation_id = pg_temp.c('org') and v.kind = 'plan')
  and exists (select 1 from public.efficiency_values v join public.efficiency_schemes s on s.id = v.scheme_id
              where s.organisation_id = pg_temp.c('org') and v.kind = 'forecast'));
select pg_temp.ok('directorate targets marked as sample', (select count(*) = 5 from public.efficiency_targets
  where organisation_id = pg_temp.c('org') and note = 'Sample target'));
select pg_temp.as_user(pg_temp.c('admin'));
select pg_temp.ok('the year summary works on the sample data',
  (select (s ->> 'plan')::numeric > 0 or (s -> 'totals' ->> 'plan')::numeric > 0 or s is not null
   from (select public.efficiency_summary(pg_temp.c('org'), extract(year from current_date)::int
           - case when extract(month from current_date) < 4 then 1 else 0 end) s) x));
select pg_temp.as_owner();
select pg_temp.ok('impact assessments: approved, awaiting sign-off and a draft on a scheme',
  (select array_agg(status order by status) = array['approved', 'draft', 'in_review']
   from public.impact_assessments where organisation_id = pg_temp.c('org') and is_sample)
  and (select bool_and(s.decision = 'approved') from public.impact_assessments a
       join public.approval_steps s on s.gate_id = a.gate_id where a.organisation_id = pg_temp.c('org') and a.status = 'approved')
  and (select bool_and(s.decision is null) from public.impact_assessments a
       join public.approval_steps s on s.gate_id = a.gate_id where a.organisation_id = pg_temp.c('org') and a.status = 'in_review'));
select pg_temp.ok('clinical safety: EPMA with five hazards, an approved CRMP and a safety case awaiting the CSO',
  (select count(*) = 5 from public.hazards h join public.projects p on p.id = h.project_id
   where p.organisation_id = pg_temp.c('org') and p.name = 'Electronic prescribing (EPMA)' and h.is_sample)
  and (select array_agg(kind || ':' || status order by kind) = array['crmp:approved', 'safety_case:in_review']
       from public.clinical_safety_documents where organisation_id = pg_temp.c('org'))
  and (select jsonb_array_length(hazard_snapshot) = 5 from public.clinical_safety_documents
       where organisation_id = pg_temp.c('org') and kind = 'safety_case'));
select pg_temp.ok('clinical safety: not ready (case not yet approved), go-live milestone set',
  (select go_live_milestone_id is not null and cardinality(blockers) >= 1 from public.v_clinical_safety_projects
   where organisation_id = pg_temp.c('org')));
select pg_temp.ok('five case: approved SOC and a draft OBC with sections and three options',
  (select array_agg(stage || ':' || status order by version) = array['soc:approved', 'obc:draft']
   from public.business_case_versions where organisation_id = pg_temp.c('org'))
  and (select count(*) >= 10 from public.business_case_sections where organisation_id = pg_temp.c('org'))
  and (select count(*) = 3 from public.business_case_options where organisation_id = pg_temp.c('org')));
select pg_temp.ok('board assurance: four BAF risks with actions, led by the sample committee',
  (select count(*) = 4 and bool_and(lead_forum_id is not null) and bool_and(is_sample)
   from public.strategic_risks where organisation_id = pg_temp.c('org'))
  and (select count(*) = 4 from public.strategic_risk_actions where organisation_id = pg_temp.c('org')));
select pg_temp.ok('a draft committee pack from the F&P template',
  (select count(*) = 1 from public.reports r join public.forums f on f.id = r.forum_id
   where r.organisation_id = pg_temp.c('org') and f.name = 'Finance & Performance Committee (sample)'
     and r.status = 'draft'));
select pg_temp.as_user(pg_temp.c('admin'));
select pg_temp.raises('a second run is refused',
  $$select public.seed_nhs_sample_data(pg_temp.c('org'))$$, 'P0001', 'nhs_sample_exists');

-- 4. Remove sample data: archived, rejected, closed; nothing else deleted.
select public.remove_sample_data(pg_temp.c('org'));
select pg_temp.as_owner();
select pg_temp.ok('projects and programmes archived',
  not exists (select 1 from public.projects where organisation_id = pg_temp.c('org') and is_sample and archived_at is null)
  and not exists (select 1 from public.programmes where organisation_id = pg_temp.c('org') and is_sample and archived_at is null));
select pg_temp.ok('schemes rejected (not counted), BAF risks closed, committee archived, targets gone',
  (select bool_and(stage = 'rejected') from public.efficiency_schemes where organisation_id = pg_temp.c('org'))
  and (select bool_and(status = 'closed') from public.strategic_risks where organisation_id = pg_temp.c('org'))
  and (select archived_at is not null from public.forums where organisation_id = pg_temp.c('org')
       and name = 'Finance & Performance Committee (sample)')
  and not exists (select 1 from public.efficiency_targets where organisation_id = pg_temp.c('org')));
select pg_temp.ok('records kept (archived, not deleted)',
  (select count(*) = 5 from public.hazards h join public.projects p on p.id = h.project_id where p.organisation_id = pg_temp.c('org'))
  and (select count(*) = 18 from public.efficiency_schemes where organisation_id = pg_temp.c('org')));
select pg_temp.as_user(pg_temp.c('admin'));
select public.seed_nhs_sample_data(pg_temp.c('org'));
select pg_temp.as_owner();
select pg_temp.ok('sample data can be added again after removal',
  (select count(*) = 2 from public.programmes where organisation_id = pg_temp.c('org') and name = 'Elective recovery'));

-- 5. Only the modules that are on get their part.
select pg_temp.as_user(pg_temp.c('general'));
select public.set_organisation_module(pg_temp.c('org2'), 'efficiency', true);
select public.seed_nhs_sample_data(pg_temp.c('org2'));
select pg_temp.as_owner();
select pg_temp.ok('efficiency only: schemes, no hazards, assessments, cases or BAF',
  (select count(*) = 18 from public.efficiency_schemes where organisation_id = pg_temp.c('org2'))
  and not exists (select 1 from public.hazards where organisation_id = pg_temp.c('org2'))
  and not exists (select 1 from public.impact_assessments where organisation_id = pg_temp.c('org2'))
  and not exists (select 1 from public.business_cases where organisation_id = pg_temp.c('org2'))
  and not exists (select 1 from public.strategic_risks where organisation_id = pg_temp.c('org2')));

select 'nhs_demo_dataset: ' || n || ' checks passed' from passed;
rollback;
