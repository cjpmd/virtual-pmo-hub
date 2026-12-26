-- Fixes from the full test of 23/12/2026: documents on a project's business case, deciding a case
-- that no approval route covers, and tasks issued only to people who can open the project.
-- Needs supabase/seed/reports_demo.sql. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/full_test_fixes.sql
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

-- Runs a statement that must be refused; returns its message and hint.
create or replace function pg_temp.refused(p_sql text) returns text language plpgsql as $$
declare v_msg text; v_hint text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_msg = message_text, v_hint = pg_exception_hint;
  return v_msg || ' [' || coalesce(v_hint, '') || ']';
end $$;

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  u_pmo constant uuid := 'd0000000-0000-4000-8000-000000000001';
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_out uuid := gen_random_uuid();
  u_contrib uuid := gen_random_uuid();
  v_ws uuid; v_ws2 uuid; v_project uuid;
  v_case uuid; v_ver uuid; v_ver2 uuid; v_doc uuid;
  r_out uuid; r_pmo uuid; r_nologin uuid; v_item uuid; v_offer uuid;
  v public.business_case_versions;
  d public.documents;
  v_res text; v_ids uuid[];
begin
  update public.organisations set is_demo = false,
    settings = jsonb_set(coalesce(settings, '{}'), '{modules}', '{}') where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active', seats_total = 50,
    current_period_end = now() + interval '30 days' where organisation_id = org;
  select p.id, p.workspace_id into v_project, v_ws from public.projects p
   where p.organisation_id = org and p.archived_at is null
     and not exists (select 1 from public.business_cases c where c.project_id = p.id) order by p.code limit 1;

  -- A contributor in the project's workspace, and one who is only in another workspace.
  insert into auth.users (id, email, email_confirmed_at) values
    (u_out, 'ftf-out@example.com', now()), (u_contrib, 'ftf-in@example.com', now());
  insert into public.profiles (id, email, display_name) values
    (u_out, 'ftf-out@example.com', 'Olive Outside'), (u_contrib, 'ftf-in@example.com', 'Ian Inside')
    on conflict (id) do update set display_name = excluded.display_name;
  insert into public.organisation_members (organisation_id, profile_id, role) values
    (org, u_out, 'contributor'), (org, u_contrib, 'contributor');
  insert into public.workspaces (organisation_id, name) values (org, 'FTF elsewhere') returning id into v_ws2;
  insert into public.workspace_members (organisation_id, workspace_id, profile_id, role) values
    (org, v_ws2, u_out, 'contributor'), (org, v_ws, u_contrib, 'contributor');
  select id into r_out from public.resources where organisation_id = org and profile_id = u_out;
  select id into r_pmo from public.resources where organisation_id = org and profile_id = u_pmo;
  insert into public.resources (organisation_id, name) values (org, 'Nora Nologin') returning id into r_nologin;
  assert r_out is not null and r_pmo is not null, 'SETUP resources for the members';

  -- 1. Documents.
  perform pg_temp.as_user(u_pmo);
  insert into public.business_cases (project_id, title) values (v_project, 'FTF case') returning id into v_case;
  v_ver := public.start_business_case_version(v_case);
  insert into public.documents (scope, business_case_id, file_name, mime_type, size_bytes)
    values ('business_case', v_case, 'case.pdf', 'application/pdf', 10) returning * into d;
  assert d.project_id is null and d.business_case_id = v_case and d.workspace_id = v_ws and d.version = 1,
    'FAIL a document on a project''s business case belongs to the case';
  assert d.storage_path = concat_ws('/', org, v_ws, 'business_case', v_case, d.id, 'case.pdf'), 'FAIL storage path: ' || d.storage_path;
  insert into public.documents (scope, business_case_id, file_name, mime_type, size_bytes)
    values ('business_case', v_case, 'case.pdf', 'application/pdf', 10) returning id into v_doc;
  assert (select version from public.documents where id = v_doc) = 2, 'FAIL the same name is version 2';
  update public.documents set archived_at = now() where id = v_doc;
  assert (select archived_at is not null and project_id is null from public.documents where id = v_doc), 'FAIL archive a case document';
  v_res := pg_temp.refused(format('update public.documents set size_bytes = 11 where id = %L', d.id));
  assert v_res is not null, 'FAIL documents stay immutable';
  insert into public.documents (scope, project_id, file_name, mime_type, size_bytes)
    values ('project', v_project, 'plan.pdf', 'application/pdf', 10) returning * into d;
  assert d.project_id = v_project, 'FAIL project documents are unchanged';

  -- 2. Deciding a case with no route.
  insert into public.business_case_options (version_id, name, whole_life_cost, delivery_cost, is_preferred)
    values (v_ver, 'Do it', 100, 80, true);
  update public.business_case_sections set content = 'x' where version_id = v_ver;
  v_res := pg_temp.refused(format('select public.decide_business_case(%L, ''approved'')', v_ver));
  assert v_res like 'Only a submitted%', 'FAIL a draft can''t be decided: ' || coalesce(v_res, 'allowed');
  perform public.submit_business_case(v_ver);
  perform pg_temp.as_user(u_contrib);
  v_res := pg_temp.refused(format('select public.decide_business_case(%L, ''approved'')', v_ver));
  assert v_res like 'Only the PMO%', 'FAIL a contributor can''t decide: ' || coalesce(v_res, 'allowed');
  perform pg_temp.as_user(u_admin);
  v_res := pg_temp.refused(format('select public.decide_business_case(%L, ''maybe'')', v_ver));
  assert v_res like 'Choose approve%', 'FAIL an unknown decision';
  v := public.decide_business_case(v_ver, 'rejected', '  Needs costs  ');
  assert v.status = 'rejected' and v.decided_at is not null, 'FAIL rejected: ' || v.status;
  assert exists (select 1 from public.approval_gates g join public.approval_steps s on s.gate_id = g.id
    where g.entity_id = v_ver and g.status = 'rejected' and g.project_id = v_project
      and s.approver_id = u_admin and s.comment = 'Needs costs' and s.decided_at is not null), 'FAIL who, when and why are recorded';
  v_res := pg_temp.refused(format('select public.decide_business_case(%L, ''approved'')', v_ver));
  assert v_res like 'Only a submitted%', 'FAIL decided once only';
  perform pg_temp.as_user(u_pmo);
  v_ver2 := public.start_business_case_version(v_case);
  perform public.submit_business_case(v_ver2);
  v := public.decide_business_case(v_ver2, 'approved', null);
  assert v.status = 'approved' and v.recorded_by = u_pmo, 'FAIL a new version can follow and be approved';

  -- With approval steps, the route is the only way.
  v_ver := public.start_business_case_version(v_case);
  perform public.submit_business_case(v_ver);
  reset role;
  insert into public.approval_gates (organisation_id, workspace_id, project_id, entity_type, entity_id, gate_type, name)
    values (org, v_ws, v_project, 'business_case_version', v_ver, 'business_case', 'Route');
  perform pg_temp.as_user(u_admin);
  v_res := pg_temp.refused(format('select public.decide_business_case(%L, ''approved'')', v_ver));
  assert v_res like '%[business_case_gate]', 'FAIL a case on a route can''t skip it: ' || coalesce(v_res, 'allowed');

  -- 3. Issued tasks.
  perform pg_temp.as_user(u_pmo);
  v_ids := public.people_without_project_access(v_project);
  assert r_out = any (v_ids) and not r_pmo = any (v_ids) and not r_nologin = any (v_ids), 'FAIL who can''t open the project';
  insert into public.work_items (project_id, title) values (v_project, 'FTF task') returning id into v_item;
  v_res := pg_temp.refused(format('insert into public.work_item_offers (work_item_id, project_id, issued_by, issued_to) values (%L, %L, %L, %L)',
    v_item, v_project, r_pmo, r_out));
  assert v_res like 'Olive Outside can''t open this project%[assignee_no_access]', 'FAIL issuing to someone outside: ' || coalesce(v_res, 'allowed');
  insert into public.work_item_offers (work_item_id, project_id, issued_by, issued_to) values (v_item, v_project, r_pmo, r_nologin);

  -- Once the project is shared with them, they can be issued a task, see it and answer it.
  perform public.share_project(v_project, u_out, null, 'view');
  assert not r_out = any (public.people_without_project_access(v_project)), 'FAIL sharing gives access';
  insert into public.work_items (project_id, title) values (v_project, 'FTF task 2') returning id into v_item;
  insert into public.work_item_offers (work_item_id, project_id, issued_by, issued_to)
    values (v_item, v_project, r_pmo, r_out) returning id into v_offer;
  perform pg_temp.as_user(u_out);
  assert exists (select 1 from public.work_items where id = v_item), 'FAIL the person sees the task';
  update public.work_item_offers set response = 'accepted' where id = v_offer;
  assert (select response from public.work_item_offers where id = v_offer) = 'accepted', 'FAIL and can accept it';
  v_res := pg_temp.refused(format('select public.people_without_project_access(%L)', v_project));
  assert v_res is not null, 'FAIL only people who can edit the project may ask';
  reset role;
  raise notice 'full_test_fixes: all checks passed';
end $$;
rollback;
