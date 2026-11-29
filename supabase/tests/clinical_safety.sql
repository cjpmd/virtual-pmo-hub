-- NHS-6: clinical safety (supabase/migrations/20261129204000_nhs_6_clinical_safety.sql): project
-- settings, hazard log on the clinical matrix, history, versioned documents with CSO sign-off,
-- the go-live gate and the report blocks. Needs only the migrations (no seed): creates its own
-- organisation, runs inside a transaction and rolls everything back. Each check raises on
-- failure; the last line prints the count passed.
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -At -f supabase/tests/clinical_safety.sql
begin;

create temp table passed (n integer);
insert into passed values (0);
grant all on passed to authenticated, anon;
create temp table ctx (k text primary key, v uuid);
grant all on ctx to authenticated, anon;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('e9600000-0000-4000-8000-000000000001', 'nhs6.admin@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000002', 'nhs6.pmo@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000003', 'nhs6.contrib@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000004', 'nhs6.cso@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000005', 'nhs6.cso2@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000006', 'nhs6.viewer@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000007', 'nhs6.deputy@example.com', now(), '{}'),
  ('e9600000-0000-4000-8000-000000000009', 'nhs6.outsider@example.com', now(), '{}');
insert into public.profiles (id, email, display_name) values
  ('e9600000-0000-4000-8000-000000000001', 'nhs6.admin@example.com', 'NHS6 Admin'),
  ('e9600000-0000-4000-8000-000000000002', 'nhs6.pmo@example.com', 'NHS6 PMO'),
  ('e9600000-0000-4000-8000-000000000003', 'nhs6.contrib@example.com', 'NHS6 Contributor'),
  ('e9600000-0000-4000-8000-000000000004', 'nhs6.cso@example.com', 'NHS6 CSO'),
  ('e9600000-0000-4000-8000-000000000005', 'nhs6.cso2@example.com', 'NHS6 Other CSO'),
  ('e9600000-0000-4000-8000-000000000006', 'nhs6.viewer@example.com', 'NHS6 Viewer'),
  ('e9600000-0000-4000-8000-000000000007', 'nhs6.deputy@example.com', 'NHS6 Deputy CSO'),
  ('e9600000-0000-4000-8000-000000000009', 'nhs6.outsider@example.com', 'NHS6 Outsider')
on conflict (id) do nothing;
insert into ctx values ('admin', 'e9600000-0000-4000-8000-000000000001'),
  ('pmo', 'e9600000-0000-4000-8000-000000000002'), ('contrib', 'e9600000-0000-4000-8000-000000000003'),
  ('cso', 'e9600000-0000-4000-8000-000000000004'), ('cso2', 'e9600000-0000-4000-8000-000000000005'),
  ('viewer', 'e9600000-0000-4000-8000-000000000006'), ('deputy', 'e9600000-0000-4000-8000-000000000007'),
  ('outsider', 'e9600000-0000-4000-8000-000000000009');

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
create function pg_temp.phase(n integer) returns uuid language sql stable security definer as $$
  select l.id from public.lifecycle_phases l where l.organisation_id = pg_temp.c('org') order by l.sort_order offset n - 1 limit 1 $$;
grant execute on function pg_temp.phase(integer) to authenticated, anon;
create function pg_temp.doc_status(id uuid) returns text language sql stable security definer as $$
  select status from public.clinical_safety_documents where clinical_safety_documents.id = doc_status.id $$;
grant execute on function pg_temp.doc_status(uuid) to authenticated, anon;
create function pg_temp.step(doc uuid) returns uuid language sql stable security definer as $$
  select s.id from public.approval_steps s join public.clinical_safety_documents d on d.gate_id = s.gate_id
  where d.id = step.doc $$;
grant execute on function pg_temp.step(uuid) to authenticated, anon;

-- Organisation (general pack) with sample data, members and a real project with a go-live milestone.
select pg_temp.as_user(pg_temp.c('admin'));
insert into ctx select 'org', public.create_organisation(p_name => 'NHS6 Org', p_sector => 'public_sector');
select public.seed_sample_data(pg_temp.c('org'));
select pg_temp.as_owner();
insert into ctx select 'ws', id from public.workspaces where organisation_id = pg_temp.c('org') limit 1;
insert into ctx select 'portfolio', id from public.portfolios where organisation_id = pg_temp.c('org') and is_sample limit 1;
insert into public.organisation_members (organisation_id, profile_id, role) values
  (pg_temp.c('org'), pg_temp.c('pmo'), 'pmo'), (pg_temp.c('org'), pg_temp.c('contrib'), 'contributor'),
  (pg_temp.c('org'), pg_temp.c('cso'), 'contributor'), (pg_temp.c('org'), pg_temp.c('cso2'), 'contributor'),
  (pg_temp.c('org'), pg_temp.c('deputy'), 'contributor'), (pg_temp.c('org'), pg_temp.c('viewer'), 'viewer');
insert into public.workspace_members (workspace_id, organisation_id, profile_id, role) values
  (pg_temp.c('ws'), pg_temp.c('org'), pg_temp.c('contrib'), 'contributor'),
  (pg_temp.c('ws'), pg_temp.c('org'), pg_temp.c('cso'), 'contributor'),
  (pg_temp.c('ws'), pg_temp.c('org'), pg_temp.c('cso2'), 'contributor'),
  (pg_temp.c('ws'), pg_temp.c('org'), pg_temp.c('deputy'), 'contributor'),
  (pg_temp.c('ws'), pg_temp.c('org'), pg_temp.c('viewer'), 'viewer')
on conflict do nothing;
insert into public.projects (workspace_id, portfolio_id, name, phase_id) values
  (pg_temp.c('ws'), pg_temp.c('portfolio'), 'Electronic prescribing', pg_temp.phase(1));
insert into ctx select 'p', id from public.projects where name = 'Electronic prescribing' and organisation_id = pg_temp.c('org');
insert into public.milestones (project_id, title, type, baseline_date, forecast_date)
values (pg_temp.c('p'), 'Go live', 'key_date', current_date + 30, current_date + 30);
insert into ctx select 'golive', id from public.milestones where project_id = pg_temp.c('p') and title = 'Go live';
select pg_temp.ok('fixture: project, go-live milestone, four phases',
  pg_temp.c('p') is not null and pg_temp.c('golive') is not null and pg_temp.phase(4) is not null);
select pg_temp.ok('system clinical matrix seeded with a 1–5 lookup',
  (select score_method = 'lookup' and private.matrix_score(to_jsonb(m), 5, 5) = 5 and private.matrix_score(to_jsonb(m), 1, 1) = 1
     and private.matrix_score(to_jsonb(m), 3, 4) = 3 and jsonb_array_length(bands) = 5
   from public.risk_matrices m where key = 'dcb_clinical' and organisation_id is null));

-- 1. Module off: nothing can be written.
select pg_temp.as_user(pg_temp.c('contrib'));
select pg_temp.raises('module off: contributor can''t set up clinical safety',
  $$insert into public.project_clinical_safety (project_id) values (pg_temp.c('p'))$$, '42501');

-- 2. Module on: the CSO governance role is seeded for a non-NHS organisation.
select pg_temp.as_user(pg_temp.c('admin'));
select public.set_organisation_module(pg_temp.c('org'), 'clinical_safety', true);
select pg_temp.ok('module on seeds the Clinical Safety Officer role',
  exists (select 1 from public.lookup_values where organisation_id = pg_temp.c('org')
          and list_key = 'governance_role' and value = 'clinical_safety_officer'));
select public.set_clinical_safety_settings(pg_temp.c('org'), '{"acceptableRating": 2}');
select pg_temp.raises('settings: rating out of range refused',
  $$select public.set_clinical_safety_settings(pg_temp.c('org'), '{"acceptableRating": 7}')$$, '22023');
select pg_temp.raises('settings: unknown matrix refused',
  $$select public.set_clinical_safety_settings(pg_temp.c('org'), '{"matrixKey": "nope"}')$$, '22023');
select pg_temp.raises('settings: a product-scored matrix refused (ratings run past 5)',
  $$select public.set_clinical_safety_settings(pg_temp.c('org'), '{"matrixKey": "nhs_5x5"}')$$, '22023');
select pg_temp.as_user(pg_temp.c('contrib'));
select pg_temp.raises('settings: admins only',
  $$select public.set_clinical_safety_settings(pg_temp.c('org'), '{"acceptableRating": 5}')$$, '42501');

-- 3. Project settings.
select pg_temp.raises('a contributor can''t start with the gate off',
  $$insert into public.project_clinical_safety (project_id, gate_enabled) values (pg_temp.c('p'), false)$$, '42501', 'clinical_safety_privileged');
select pg_temp.raises('the CSO must hold the role',
  $$insert into public.project_clinical_safety (project_id, cso_profile_id) values (pg_temp.c('p'), pg_temp.c('cso'))$$, '22023', 'governance_role_unassigned');
insert into public.project_clinical_safety (project_id, standard) values (pg_temp.c('p'), 'both');
select pg_temp.ok('settings: workspace stamped, acceptable rating from the organisation (2), gate on',
  (select workspace_id = pg_temp.c('ws') and acceptable_rating = 2 and gate_enabled and applies
   from public.project_clinical_safety where project_id = pg_temp.c('p')));
select pg_temp.as_user(pg_temp.c('pmo'));
insert into public.governance_role_holders (organisation_id, role_key, profile_id, is_deputy) values
  (pg_temp.c('org'), 'clinical_safety_officer', pg_temp.c('cso'), false),
  (pg_temp.c('org'), 'clinical_safety_officer', pg_temp.c('cso2'), false),
  (pg_temp.c('org'), 'clinical_safety_officer', pg_temp.c('deputy'), true);
select pg_temp.as_user(pg_temp.c('contrib'));
update public.project_clinical_safety set cso_profile_id = pg_temp.c('cso'), go_live_milestone_id = pg_temp.c('golive'),
  acceptable_rating = 1 where project_id = pg_temp.c('p');
select pg_temp.ok('a contributor can assign the CSO and go-live milestone and tighten the rating',
  (select cso_profile_id = pg_temp.c('cso') and go_live_milestone_id = pg_temp.c('golive') and acceptable_rating = 1
   from public.project_clinical_safety where project_id = pg_temp.c('p')));
select pg_temp.raises('a contributor can''t loosen the rating',
  $$update public.project_clinical_safety set acceptable_rating = 3 where project_id = pg_temp.c('p')$$, '42501', 'clinical_safety_privileged');
select pg_temp.raises('a contributor can''t switch the gate off',
  $$update public.project_clinical_safety set gate_enabled = false where project_id = pg_temp.c('p')$$, '42501', 'clinical_safety_privileged');
select pg_temp.raises('a contributor can''t change the CSO',
  $$update public.project_clinical_safety set cso_profile_id = pg_temp.c('cso2') where project_id = pg_temp.c('p')$$, '42501', 'clinical_safety_privileged');
select pg_temp.raises('a contributor can''t clear the go-live milestone',
  $$update public.project_clinical_safety set go_live_milestone_id = null where project_id = pg_temp.c('p')$$, '42501', 'clinical_safety_privileged');
select pg_temp.as_user(pg_temp.c('cso'));
update public.project_clinical_safety set acceptable_rating = 2 where project_id = pg_temp.c('p');
select pg_temp.ok('the assigned CSO can relax the rating',
  (select acceptable_rating = 2 from public.project_clinical_safety where project_id = pg_temp.c('p')));
select pg_temp.as_user(pg_temp.c('viewer'));
select pg_temp.ok('viewer reads the settings', (select count(*) = 1 from public.project_clinical_safety where project_id = pg_temp.c('p')));
select pg_temp.raises('viewer can''t add a hazard',
  $$insert into public.hazards (project_id, title, initial_severity, initial_likelihood) values (pg_temp.c('p'), 'x', 1, 1)$$, '42501');
select pg_temp.as_user(pg_temp.c('outsider'));
select pg_temp.ok('outsider sees nothing', (select count(*) = 0 from public.project_clinical_safety)
  and (select count(*) = 0 from public.v_clinical_safety_projects));

-- 4. Hazard log.
select pg_temp.as_user(pg_temp.c('contrib'));
insert into public.hazards (project_id, title, causes, effect, potential_harm, initial_severity, initial_likelihood, initial_rating)
values (pg_temp.c('p'), 'Wrong dose displayed', 'Unit conversion error', 'Prescriber sees wrong dose', 'Overdose', 4, 3, 1);
insert into ctx select 'h1', id from public.hazards where project_id = pg_temp.c('p') and title = 'Wrong dose displayed';
select pg_temp.ok('hazard: ref HAZ-n, clinical matrix, initial rating from the lookup (L3 × S4 = 3)',
  (select ref like 'HAZ-%' and initial_rating = 3 and residual_rating is null
     and risk_matrix_id = (select id from public.risk_matrices where key = 'dcb_clinical' and organisation_id is null)
   from public.hazards where id = pg_temp.c('h1')));
select pg_temp.raises('levels off the matrix refused',
  $$insert into public.hazards (project_id, title, initial_severity, initial_likelihood) values (pg_temp.c('p'), 'x', 6, 1)$$, '22023');
select pg_temp.raises('residual needs both severity and likelihood',
  $$update public.hazards set residual_severity = 2 where id = pg_temp.c('h1')$$, '23514');
select pg_temp.raises('closing needs a reason',
  $$update public.hazards set status = 'closed' where id = pg_temp.c('h1')$$, '23514');
select pg_temp.raises('the matrix can''t be changed',
  $$update public.hazards set risk_matrix_id = (select id from public.risk_matrices where key = 'nhs_5x5' and organisation_id is null) where id = pg_temp.c('h1')$$, '42501');
insert into public.hazard_controls (hazard_id, description, status) values (pg_temp.c('h1'), 'Fixed units on dose field', 'planned');
select pg_temp.ok('control: workspace and project stamped from the hazard',
  (select workspace_id = pg_temp.c('ws') and project_id = pg_temp.c('p') from public.hazard_controls where hazard_id = pg_temp.c('h1')));
update public.hazard_controls set status = 'verified', evidence = 'Test script TS-14' where hazard_id = pg_temp.c('h1');
update public.hazards set residual_severity = 4, residual_likelihood = 1, status = 'mitigated' where id = pg_temp.c('h1');
select pg_temp.ok('residual rating from the lookup (L1 × S4 = 2)',
  (select residual_rating = 2 from public.hazards where id = pg_temp.c('h1')));
select pg_temp.ok('history: created, control added and updated, hazard updated with old and new values',
  (select count(*) filter (where action = 'created') = 1 and count(*) filter (where action = 'control_added') = 1
     and count(*) filter (where action = 'control_updated') = 1
     and bool_or(action = 'updated' and changes -> 'residual_rating' ->> 'to' = '2' and changes -> 'status' ->> 'from' = 'open')
   from public.hazard_history where hazard_id = pg_temp.c('h1')));
select pg_temp.raises('history can''t be written by clients',
  $$insert into public.hazard_history (hazard_id, action) values (pg_temp.c('h1'), 'updated')$$, '42501');
select pg_temp.raises('hazards can''t be deleted',
  $$delete from public.hazards where id = pg_temp.c('h1')$$, '42501');
insert into public.hazards (project_id, title, initial_severity, initial_likelihood)
values (pg_temp.c('p'), 'Alert fatigue', 3, 4);
insert into ctx select 'h2', id from public.hazards where project_id = pg_temp.c('p') and title = 'Alert fatigue';
select pg_temp.ok('view: current rating, band and over-threshold (3 > 2)',
  (select current_rating = 3 and over_threshold and current_band ->> 'key' = 'undesirable'
   from public.v_hazards where id = pg_temp.c('h2'))
  and (select not over_threshold and controls_total = 1 and controls_done = 1 from public.v_hazards where id = pg_temp.c('h1')));

-- 5. Documents and CSO sign-off.
select pg_temp.raises('a client can''t create an approved version',
  $$insert into public.clinical_safety_documents (project_id, kind, status) values (pg_temp.c('p'), 'safety_case', 'approved')$$, '42501');
insert into public.clinical_safety_documents (project_id, kind, version) values (pg_temp.c('p'), 'safety_case', 9);
insert into ctx select 'sc1', id from public.clinical_safety_documents where project_id = pg_temp.c('p') and kind = 'safety_case';
select pg_temp.ok('document: draft v1 with a default title whatever version the client asks',
  (select status = 'draft' and version = 1 and title = 'Clinical Safety Case Report v1'
   from public.clinical_safety_documents where id = pg_temp.c('sc1')));
select pg_temp.raises('one open version per kind',
  $$insert into public.clinical_safety_documents (project_id, kind) values (pg_temp.c('p'), 'safety_case')$$, '23505');
select pg_temp.raises('submitting needs a summary and residual ratings',
  $$select public.submit_clinical_safety_document(pg_temp.c('sc1'))$$, '22023', 'clinical_safety_incomplete');
update public.clinical_safety_documents set summary = 'Safety case for go-live of e-prescribing.' where id = pg_temp.c('sc1');
update public.hazards set residual_severity = 3, residual_likelihood = 4 where id = pg_temp.c('h2');
select public.submit_clinical_safety_document(pg_temp.c('sc1'));
select pg_temp.ok('submitted: in review, one CSO step, hazard log frozen on the document',
  (select d.status = 'in_review' and jsonb_array_length(d.hazard_snapshot) = 2
     and (select count(*) = 1 from public.approval_steps s where s.gate_id = d.gate_id and s.governance_role = 'clinical_safety_officer')
   from public.clinical_safety_documents d where d.id = pg_temp.c('sc1')));
select pg_temp.raises('a submitted version can''t be edited',
  $$update public.clinical_safety_documents set summary = 'changed' where id = pg_temp.c('sc1')$$, '42501', 'clinical_safety_locked');
select pg_temp.raises('the sign-off gate can''t be changed by a client',
  $$delete from public.approval_steps where id = pg_temp.step(pg_temp.c('sc1'))$$, '42501', 'module_gate_locked');
select pg_temp.raises('a contributor without the role can''t decide',
  $$select public.decide_clinical_safety_document(pg_temp.step(pg_temp.c('sc1')), 'approved')$$, '42501');
select pg_temp.as_user(pg_temp.c('cso2'));
select pg_temp.raises('another CSO can''t sign off a project with an assigned CSO',
  $$select public.decide_clinical_safety_document(pg_temp.step(pg_temp.c('sc1')), 'approved')$$, '42501', 'clinical_safety_cso_only');
select pg_temp.as_user(pg_temp.c('cso'));
select pg_temp.raises('rejecting needs a reason',
  $$select public.decide_clinical_safety_document(pg_temp.step(pg_temp.c('sc1')), 'rejected')$$, '22023');
select public.decide_clinical_safety_document(pg_temp.step(pg_temp.c('sc1')), 'rejected', 'Alert fatigue needs a control.');
select pg_temp.ok('rejected', pg_temp.doc_status(pg_temp.c('sc1')) = 'rejected');
select pg_temp.as_user(pg_temp.c('contrib'));
update public.clinical_safety_documents set summary = 'Safety case v1, revised.' where id = pg_temp.c('sc1');
select public.submit_clinical_safety_document(pg_temp.c('sc1'));
select pg_temp.as_user(pg_temp.c('deputy'));
select public.decide_clinical_safety_document(pg_temp.step(pg_temp.c('sc1')), 'approved', 'Accepted.');
select pg_temp.ok('a deputy CSO can sign off; approved', pg_temp.doc_status(pg_temp.c('sc1')) = 'approved');

-- 6. The go-live gate: rating 3 hazard above the acceptable 2 still blocks.
select pg_temp.as_user(pg_temp.c('contrib'));
select pg_temp.ok('readiness: not ready, one hazard above the acceptable rating',
  (select not (r ->> 'ready')::boolean and (r ->> 'gated')::boolean and jsonb_array_length(r -> 'blockers') = 1
   from (select public.clinical_safety_readiness(pg_temp.c('p')) r) x));
select pg_temp.raises('go-live milestone blocked',
  $$update public.milestones set actual_date = current_date where id = pg_temp.c('golive')$$, 'P0001', 'clinical_safety_required');
select pg_temp.as_user(pg_temp.c('admin'));
select public.set_clinical_safety_settings(pg_temp.c('org'), jsonb_build_object('gatePhaseId', pg_temp.phase(3)));
select pg_temp.as_user(pg_temp.c('pmo'));
update public.projects set phase_id = pg_temp.phase(2) where id = pg_temp.c('p');
select pg_temp.raises('moving into the gate phase blocked',
  $$update public.projects set phase_id = pg_temp.phase(3) where id = pg_temp.c('p')$$, 'P0001', 'clinical_safety_required');
select pg_temp.as_user(pg_temp.c('contrib'));
insert into public.hazard_controls (hazard_id, description, status) values (pg_temp.c('h2'), 'Tiered alerts', 'implemented');
update public.hazards set residual_severity = 2, residual_likelihood = 2, status = 'mitigated' where id = pg_temp.c('h2');
select pg_temp.ok('readiness: ready once the hazard is within the acceptable rating',
  (select (r ->> 'ready')::boolean from (select public.clinical_safety_readiness(pg_temp.c('p')) r) x));
select pg_temp.as_user(pg_temp.c('pmo'));
update public.projects set phase_id = pg_temp.phase(3) where id = pg_temp.c('p');
select pg_temp.as_user(pg_temp.c('contrib'));
update public.milestones set actual_date = current_date where id = pg_temp.c('golive');
select pg_temp.ok('gate passes: phase moved and go-live recorded',
  (select phase_id = pg_temp.phase(3) from public.projects where id = pg_temp.c('p'))
  and (select actual_date = current_date from public.milestones where id = pg_temp.c('golive')));

-- 7. A new version supersedes the old one; gaps list and module off.
insert into public.clinical_safety_documents (project_id, kind, summary) values (pg_temp.c('p'), 'safety_case', 'v2');
insert into ctx select 'sc2', id from public.clinical_safety_documents where project_id = pg_temp.c('p') and kind = 'safety_case' and version = 2;
select public.submit_clinical_safety_document(pg_temp.c('sc2'));
select pg_temp.as_user(pg_temp.c('cso'));
select public.decide_clinical_safety_document(pg_temp.step(pg_temp.c('sc2')), 'approved');
select pg_temp.ok('v2 approved supersedes v1', pg_temp.doc_status(pg_temp.c('sc2')) = 'approved'
  and pg_temp.doc_status(pg_temp.c('sc1')) = 'superseded');
select pg_temp.as_user(pg_temp.c('contrib'));
update public.hazards set status = 'open', residual_severity = 5, residual_likelihood = 5 where id = pg_temp.c('h2');
select pg_temp.as_user(pg_temp.c('pmo'));
select pg_temp.ok('gaps: a project past the gate with a hazard above threshold is listed',
  (select count(*) = 1 from public.clinical_safety_gaps(pg_temp.c('org')) g where g.project_id = pg_temp.c('p') and g.go_live_done));
select pg_temp.ok('view: documents summary by kind',
  (select documents -> 'safety_case' ->> 'approved_version' = '2' and over_threshold = 1
   from public.v_clinical_safety_projects where project_id = pg_temp.c('p')));

-- 8. Report blocks (as the caller, with a hand-built context).
select pg_temp.as_user(pg_temp.c('pmo'));
select pg_temp.ok('block: hazards by rating',
  (select (b ->> 'total')::int = 2 and (b ->> 'over_threshold')::int = 1 and jsonb_array_length(b -> 'ratings') = 5
   from (select private.rb_clinical_hazards_by_rating(jsonb_build_object('organisation_id', pg_temp.c('org'),
           'project_ids', jsonb_build_array(pg_temp.c('p')), 'as_at', current_date), '{}') b) x));
select pg_temp.ok('block: hazards over threshold',
  (select (b ->> 'count')::int = 1 and b -> 'rows' -> 0 ->> 'rating' = '5'
   from (select private.rb_clinical_hazards_over_threshold(jsonb_build_object('organisation_id', pg_temp.c('org'),
           'project_ids', jsonb_build_array(pg_temp.c('p')), 'as_at', current_date), '{}') b) x));
select pg_temp.ok('block: safety status',
  (select (b ->> 'total')::int = 1 and (b ->> 'ready')::int = 0 and b -> 'rows' -> 0 -> 'safety_case' ->> 'approved_version' = '2'
   from (select private.rb_clinical_safety_status(jsonb_build_object('organisation_id', pg_temp.c('org'),
           'project_ids', jsonb_build_array(pg_temp.c('p')), 'as_at', current_date), '{}') b) x));
select pg_temp.ok('blocks are partner-unsafe', private.partner_unsafe_blocks() @> array['clinical_hazards_by_rating',
  'clinical_hazards_over_threshold', 'clinical_safety_status']);

select pg_temp.as_user(pg_temp.c('admin'));
select public.set_organisation_module(pg_temp.c('org'), 'clinical_safety', false);
select pg_temp.as_user(pg_temp.c('contrib'));
select pg_temp.ok('module off: data still readable', (select count(*) = 2 from public.hazards where project_id = pg_temp.c('p')));
update public.hazards set title = 'x' where id = pg_temp.c('h1');
select pg_temp.ok('module off: hazards not writable', (select title = 'Wrong dose displayed' from public.hazards where id = pg_temp.c('h1')));
select pg_temp.raises('module off: no new hazards',
  $$insert into public.hazards (project_id, title, initial_severity, initial_likelihood) values (pg_temp.c('p'), 'x', 1, 1)$$, '42501');
select pg_temp.ok('module off: gate off, readiness not gated',
  (select not (r ->> 'gated')::boolean from (select public.clinical_safety_readiness(pg_temp.c('p')) r) x));

-- 9. Housekeeping.
select pg_temp.as_owner();
select pg_temp.ok('audited', (select count(*) > 0 from public.audit_log where entity_table = 'hazards'
  and organisation_id = pg_temp.c('org')));
select pg_temp.ok('read-only triggers present', (select count(*) = 5 from pg_trigger where tgname = 'zz_org_read_only'
  and tgrelid in ('public.project_clinical_safety'::regclass, 'public.hazards'::regclass, 'public.hazard_controls'::regclass,
                  'public.hazard_history'::regclass, 'public.clinical_safety_documents'::regclass)));
select pg_temp.ok('views are security invoker', (select bool_and(reloptions @> '{security_invoker=true}') from pg_class
  where oid in ('public.v_hazards'::regclass, 'public.v_clinical_safety_projects'::regclass)));
select pg_temp.ok('locked gate types include clinical safety', private.locked_gate_types() @> array['clinical_safety', 'impact_assessment']);

select 'clinical_safety: ' || n || ' checks passed' from passed;
rollback;
