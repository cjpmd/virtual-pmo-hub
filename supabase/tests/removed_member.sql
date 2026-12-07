-- GL-26: removing a member stops their access at once, in the session they already have: every
-- public table and view with organisation_id (generated, so new tables are covered) shows them
-- nothing, their writes are refused, and the organisation drops out of their memberships.
-- Needs supabase/seed/reports_demo.sql. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/removed_member.sql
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
create or replace function pg_temp.visible_tables(p_org uuid) returns text[] language plpgsql as $$
declare
  r record;
  n bigint;
  found text[] := '{}';
begin
  for r in
    select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'organisation_id' and not a.attisdropped
    where s.nspname = 'public' and c.relkind in ('r', 'v')
      and has_table_privilege('authenticated', c.oid, 'select')
  loop
    execute format('select count(*) from public.%I where organisation_id = $1', r.relname) into n using p_org;
    if n > 0 then found := found || r.relname::text; end if;
  end loop;
  return found;
end $$;
grant execute on function pg_temp.visible_tables(uuid) to authenticated;

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_pmo constant uuid := 'd0000000-0000-4000-8000-000000000001';
  v_project uuid;
  v_ws uuid;
  before_tables text[];
  t text[];
  v_err text;
  checks int := 0;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  select id, workspace_id into v_project, v_ws from public.projects where organisation_id = org limit 1;

  -- The PMO (the widest non-admin access) reads plenty before removal.
  perform pg_temp.as_user(u_pmo);
  before_tables := pg_temp.visible_tables(org);
  assert cardinality(before_tables) > 10, format('SETUP the PMO sees %s tables', cardinality(before_tables));

  perform pg_temp.as_user(u_admin);
  perform public.remove_member(org, u_pmo);

  -- Same kind of session, straight after: nothing.
  perform pg_temp.as_user(u_pmo);
  t := pg_temp.visible_tables(org);
  assert cardinality(t) = 0, 'removed member still sees ' || array_to_string(t, ', ');
  assert not exists (select 1 from public.organisation_members where organisation_id = org and profile_id = u_pmo),
    'membership gone';
  assert not exists (select 1 from public.workspace_members where organisation_id = org and profile_id = u_pmo),
    'workspace memberships gone';
  begin
    insert into public.risks (organisation_id, workspace_id, project_id, title) values (org, v_ws, v_project, 'GL-26');
    v_err := null;
  exception when others then
    v_err := sqlstate;
  end;
  assert v_err is not null, 'removed member can''t write';
  checks := checks + 5;

  -- Their own personal items in the organisation: no edits or deletes once removed.
  perform set_config('role', 'postgres', true);
  execute 'reset role';
  insert into public.dashboards (organisation_id, owner_id, name, layout)
  values (org, u_pmo, 'GL-26 mine', '{}'::jsonb);
  insert into public.saved_views (organisation_id, owner_id, board_key, name, config)
  values (org, u_pmo, 'gl26', 'GL-26 view', '{}'::jsonb);
  perform pg_temp.as_user(u_pmo);
  update public.dashboards set name = 'changed' where owner_id = u_pmo and organisation_id = org;
  delete from public.saved_views where owner_id = u_pmo and organisation_id = org;
  execute 'reset role';
  assert (select name from public.dashboards where owner_id = u_pmo and organisation_id = org) = 'GL-26 mine',
    'removed member can''t edit their dashboard';
  assert exists (select 1 from public.saved_views where owner_id = u_pmo and organisation_id = org),
    'removed member can''t delete their saved view';
  -- A project request they wrote no longer lets them start a business case.
  update public.project_requests set created_by = u_pmo where id = (select id from public.project_requests where organisation_id = org limit 1);
  perform pg_temp.as_user(u_pmo);
  assert cardinality(private.my_authored_request_ids()) = 0, 'authored requests don''t count after removal';
  assert cardinality(private.my_incomplete_document_ids()) = 0, 'uploads don''t count after removal';
  checks := checks + 4;

  raise notice 'removed_member: % checks passed (% tables visible before removal, 0 after)', checks, cardinality(before_tables);
end $$;

rollback;
