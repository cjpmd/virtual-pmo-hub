-- GL-30: people without an ORMO login. Managers add and edit them, nobody links a login by update,
-- one login-less person per email, joining by email claims the record (never a placeholder),
-- PMO links one to a member, and removal deletes or clears the personal details.
-- Needs supabase/seed/reports_demo.sql. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/people_without_login.sql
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
create or replace function pg_temp.as_owner() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
-- Errors with their hint (or SQLSTATE when there's no hint).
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
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_pmo constant uuid := 'd0000000-0000-4000-8000-000000000001';
  u_mgr constant uuid := 'd0000000-0000-4000-8000-000000000004';
  u_contrib constant uuid := 'd0000000-0000-4000-8000-000000000003';
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';
  u_new constant uuid := 'd0000000-0000-4000-8000-0000000003a1';
  u_other constant uuid := 'd0000000-0000-4000-8000-0000000003a2';
  v_ws uuid;
  v_project uuid;
  v_sam uuid;
  v_jo uuid;
  v_ph uuid;
  v_own uuid;
  v_res text;
  e text;
  checks int := 0;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  update public.organisation_members set role = 'manager' where organisation_id = org and profile_id = u_mgr;
  select id, workspace_id into v_project, v_ws from public.projects where organisation_id = org limit 1;

  -- A manager adds a person without a login.
  perform pg_temp.as_user(u_mgr);
  insert into public.resources (organisation_id, name, email, job_title, is_bookable)
  values (org, 'Sam Contractor', '  Sam@Example.COM ', 'Analyst', true) returning id into v_sam;
  assert (select email from public.resources where id = v_sam) = 'sam@example.com', 'email normalised';
  update public.resources set job_title = 'Senior analyst' where id = v_sam;
  assert (select job_title from public.resources where id = v_sam) = 'Senior analyst', 'manager edits';
  checks := checks + 2;

  -- ... but can't link a login by update, or edit a member's record.
  e := pg_temp.err(format('update public.resources set profile_id = %L where id = %L', u_viewer, v_sam));
  assert e is not null or (select profile_id from public.resources where id = v_sam) is null, 'manager can''t link';
  assert (select count(*) from public.resources where id = v_sam and profile_id is null) = 1, 'still login-less';
  update public.resources set job_title = 'Hacked' where organisation_id = org and profile_id = u_viewer;
  perform pg_temp.as_owner();
  assert (select job_title from public.resources where organisation_id = org and profile_id = u_viewer) is distinct from 'Hacked',
    'manager can''t edit a member''s record';
  checks := checks + 3;

  -- Contributors and viewers can't add people.
  perform pg_temp.as_user(u_contrib);
  e := pg_temp.err(format('insert into public.resources (organisation_id, name) values (%L, ''Nope'')', org));
  assert e = '42501', 'contributor refused: ' || coalesce(e, 'allowed');
  perform pg_temp.as_user(u_viewer);
  e := pg_temp.err(format('insert into public.resources (organisation_id, name) values (%L, ''Nope'')', org));
  assert e = '42501', 'viewer refused: ' || coalesce(e, 'allowed');
  checks := checks + 2;

  -- One login-less person per email; bad addresses refused.
  perform pg_temp.as_user(u_mgr);
  e := pg_temp.err(format('insert into public.resources (organisation_id, name, email) values (%L, ''Sam Two'', ''SAM@example.com'')', org));
  assert e = 'resource_email_taken', 'duplicate email: ' || coalesce(e, 'allowed');
  e := pg_temp.err(format('insert into public.resources (organisation_id, name, email) values (%L, ''Bad'', ''not-an-email'')', org));
  assert e = 'resource_email_invalid', 'invalid email: ' || coalesce(e, 'allowed');
  e := pg_temp.err(format('insert into public.resources (organisation_id, name, email) values (%L, ''Pmo twin'', ''pmo@reports-demo.test'')', org));
  assert e = 'resource_email_taken', 'a member''s address: ' || coalesce(e, 'allowed');
  checks := checks + 3;

  -- A placeholder with the same email is never claimed on joining.
  perform pg_temp.as_owner();
  insert into public.resources (organisation_id, name, email, is_placeholder, placeholder_role)
  values (org, 'BA TBC', 'newbie@example.com', true, 'Business analyst') returning id into v_ph;

  -- Sam is booked and assigned, then joins with the same address: the record becomes theirs.
  insert into public.project_team_members (organisation_id, workspace_id, project_id, role, resource_id)
  values (org, v_ws, v_project, 'team_member', v_sam);
  insert into auth.users (id, email) values (u_new, 'sam@example.com');
  insert into public.organisation_members (organisation_id, profile_id, role) values (org, u_new, 'contributor');
  assert (select profile_id from public.resources where id = v_sam) = u_new, 'joining claims the login-less record';
  assert (select count(*) from public.resources where organisation_id = org and profile_id = u_new) = 1, 'no duplicate record';
  checks := checks + 2;

  insert into auth.users (id, email) values (u_other, 'newbie@example.com');
  insert into public.organisation_members (organisation_id, profile_id, role) values (org, u_other, 'viewer');
  assert (select profile_id from public.resources where id = v_ph) is null, 'placeholder not claimed';
  select id into v_own from public.resources where organisation_id = org and profile_id = u_other;
  assert v_own is not null and v_own <> v_ph, 'member got their own record';
  checks := checks + 2;

  -- Jo has no login and joined as u_other under a different address: PMO links them.
  perform pg_temp.as_user(u_mgr);
  insert into public.resources (organisation_id, name, email) values (org, 'Jo Bloggs', 'jo.personal@example.com')
  returning id into v_jo;
  e := pg_temp.err(format('select public.link_person_to_member(%L, %L)', v_jo, u_other));
  assert e = '42501', 'manager can''t link: ' || coalesce(e, 'allowed');
  perform pg_temp.as_user(u_pmo);
  e := pg_temp.err(format('select public.link_person_to_member(%L, %L)', v_sam, u_other));
  assert e = 'resource_linked', 'already linked: ' || coalesce(e, 'allowed');
  perform public.link_person_to_member(v_jo, u_other);
  assert (select profile_id from public.resources where id = v_jo) = u_other, 'linked';
  assert not exists (select 1 from public.resources where id = v_own), 'unused own record removed';
  assert (select email from public.resources where id = v_jo) = 'newbie@example.com', 'email follows the login';
  checks := checks + 5;

  -- A member whose own record is in use can't be linked automatically.
  perform pg_temp.as_user(u_mgr);
  insert into public.resources (organisation_id, name) values (org, 'Viv Spare') returning id into v_jo;
  perform pg_temp.as_owner();
  insert into public.project_team_members (organisation_id, workspace_id, project_id, role, resource_id)
  select org, v_ws, v_project, 'team_member', r.id from public.resources r where r.organisation_id = org and r.profile_id = u_viewer;
  perform pg_temp.as_user(u_admin);
  e := pg_temp.err(format('select public.link_person_to_member(%L, %L)', v_jo, u_viewer));
  assert e = 'member_resource_in_use', 'in use: ' || coalesce(e, 'allowed');
  checks := checks + 1;

  -- Removing: unreferenced → deleted; referenced → cleared; members can't be removed here.
  perform pg_temp.as_user(u_mgr);
  v_res := public.remove_person(v_jo);
  assert v_res = 'deleted' and not exists (select 1 from public.resources where id = v_jo), 'unreferenced deleted';
  insert into public.resources (organisation_id, name, email, job_title) values (org, 'Kim Temp', 'kim@example.com', 'Tester')
  returning id into v_jo;
  perform pg_temp.as_owner();
  update public.risks set owner_id = v_jo where id = (select id from public.risks where organisation_id = org limit 1);
  perform pg_temp.as_user(u_mgr);
  v_res := public.remove_person(v_jo);
  assert v_res = 'anonymised', 'referenced anonymised';
  assert (select row(name, email, job_title, is_active, is_bookable)::text from public.resources where id = v_jo)
         = row('Removed person', null::text, null::text, false, false)::text, 'personal details cleared';
  assert exists (select 1 from public.risks where owner_id = v_jo), 'records keep the placeholder name';
  e := pg_temp.err(format('select public.remove_person(%L)', v_sam));
  assert e = 'resource_linked', 'member refused: ' || coalesce(e, 'allowed');
  perform pg_temp.as_user(u_contrib);
  e := pg_temp.err(format('select public.remove_person(%L)', v_jo));
  assert e = '42501', 'contributor refused: ' || coalesce(e, 'allowed');
  checks := checks + 6;

  raise notice 'people_without_login: % checks passed', checks;
end $$;

rollback;
