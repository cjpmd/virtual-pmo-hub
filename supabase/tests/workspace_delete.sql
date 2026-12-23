-- Deleting a workspace: allowed once empty even if it has had members (its audit rows move to the
-- organisation), still refused while it holds records or for someone without the right.
-- Needs supabase/seed/reports_demo.sql. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/workspace_delete.sql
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

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_pmo constant uuid := 'd0000000-0000-4000-8000-000000000001';
  v_ws uuid;
  v_busy uuid;
  n_before bigint;
  n bigint;
  v_err text;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;

  perform pg_temp.as_user(u_admin);
  insert into public.workspaces (organisation_id, name) values (org, 'Used then emptied');
  select id into v_ws from public.workspaces where organisation_id = org and name = 'Used then emptied';
  insert into public.workspace_members (workspace_id, organisation_id, profile_id, role) values (v_ws, org, u_pmo, 'viewer');

  reset role;
  select count(*) into n_before from public.audit_log where workspace_id = v_ws;
  assert n_before > 0, 'SETUP adding a member writes an audit row';

  -- With a member still in it: the memberships go with the workspace.
  perform pg_temp.as_user(u_admin);
  delete from public.workspaces where id = v_ws;
  reset role;
  assert not exists (select 1 from public.workspaces where id = v_ws), 'FAIL the emptied workspace is deleted';
  assert not exists (select 1 from public.workspace_members where workspace_id = v_ws), 'FAIL memberships go too';

  -- Every audit row is kept, plus the membership's removal and the deletion itself.
  select count(*) into n from public.audit_log
   where organisation_id = org and workspace_id is null and detail -> 'workspace' ->> 'id' = v_ws::text
     and detail -> 'workspace' ->> 'name' = 'Used then emptied';
  assert n = n_before + 1, format('FAIL audit rows kept: %s before, %s after', n_before, n);
  assert exists (select 1 from public.audit_log where entity_table = 'workspaces' and entity_id = v_ws
    and action = 'delete' and actor_id = u_admin), 'FAIL the deletion is audited, with who did it';

  -- A workspace holding records is still refused, and nothing of it changes.
  select workspace_id into v_busy from public.projects where organisation_id = org limit 1;
  insert into public.workspaces (organisation_id, name) values (org, 'Another active one');
  select count(*) into n_before from public.audit_log where workspace_id = v_busy;
  perform pg_temp.as_user(u_admin);
  begin
    delete from public.workspaces where id = v_busy;
    v_err := null;
  exception when others then v_err := sqlstate;
  end;
  reset role;
  assert v_err = '23503', format('FAIL a workspace with records is refused, got %s', v_err);
  select count(*) into n from public.audit_log where workspace_id = v_busy;
  assert n = n_before, 'FAIL a refused delete leaves the audit rows alone';

  -- Someone who isn't an admin still can't.
  insert into public.workspaces (organisation_id, name) values (org, 'Not yours') returning id into v_ws;
  perform pg_temp.as_user(u_pmo);
  begin
    delete from public.workspaces where id = v_ws;
  exception when others then null;
  end;
  reset role;
  assert exists (select 1 from public.workspaces where id = v_ws), 'FAIL a non-admin cannot delete a workspace';
  assert not has_function_privilege('authenticated', 'private.release_workspace_audit()', 'execute'), 'FAIL not callable';
end $$;
select 'workspace_delete ok';
rollback;
