-- GL-23 Require Microsoft sign-in: with the rule on, a password session sees and writes nothing of
-- the organisation, a Microsoft session from one of its Entra tenants is unaffected, another
-- tenant is refused, other organisations are unaffected, system reads (no session_id) still work,
-- and the lock-out guards hold. Needs supabase/seed/reports_demo.sql. Rolled back.
--   supabase/tests/local/run.sh migrate && run.sh seed &&
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/microsoft_signin.sql
begin;

-- Session claims as Supabase Auth issues them: session_id plus amr ('password' or 'oauth').
create or replace function pg_temp.as_session(p_user uuid, p_method text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'amr', json_build_array(json_build_object('method', p_method, 'timestamp', extract(epoch from now())::int))
  )::text, true);
  execute 'set local role authenticated';
end $$;
-- GL-17b-style claims: no session_id, no amr.
create or replace function pg_temp.as_system_reader(p_user uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_postgres() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;
create or replace function pg_temp.err(p_sql text) returns text language plpgsql as $$
declare
  v_hint text;
  v_state text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint, v_state = returned_sqlstate;
  return coalesce(nullif(v_hint, ''), v_state);
end $$;
-- Rows of one organisation visible to the current session, summed over every public table and
-- view with organisation_id (generated, so new tables are covered).
create or replace function pg_temp.visible_rows(p_org uuid) returns bigint language plpgsql as $$
declare
  r record;
  n bigint;
  total bigint := 0;
begin
  for r in
    select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'organisation_id' and not a.attisdropped
    where s.nspname = 'public' and c.relkind in ('r', 'v')
      and has_table_privilege('authenticated', c.oid, 'select')
  loop
    execute format('select count(*) from public.%I where organisation_id = $1', r.relname) into n using p_org;
    total := total + n;
  end loop;
  return total;
end $$;
-- Tables and views with at least one of the organisation's rows visible (to name a leak).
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
grant execute on function pg_temp.visible_rows(uuid), pg_temp.visible_tables(uuid) to authenticated;

do $$
declare
  org constant uuid := 'd0000000-0000-4000-8000-000000000100';
  other_org constant uuid := 'd0000000-0000-4000-8000-000000000300';
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_contrib constant uuid := 'd0000000-0000-4000-8000-000000000003';
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';
  u_other_admin constant uuid := 'd0000000-0000-4000-8000-000000000006';
  tenant constant text := '11111111-1111-4111-8111-111111111111';
  other_tenant constant text := '22222222-2222-4222-8222-222222222222';
  v_tenant_row uuid;
  v_project uuid;
  v_ws uuid;
  before_rows bigint;
  admin_rows bigint;
  other_rows bigint;
  n bigint;
  e text;
  t text[];
  checks int := 0;
begin
  -- Setup (as the owner): a real, writable organisation with an Entra tenant; Microsoft
  -- identities for the admin and the contributor (right tenant) and the viewer (another tenant);
  -- the contributor is also a member of another organisation.
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  assert private.organisation_is_writable(org), 'SETUP organisation writable';
  insert into public.organisation_join_domains (organisation_id, kind, value, verified_via)
  values (org, 'entra_tenant', tenant, 'admin_microsoft_sign_in') returning id into v_tenant_row;
  insert into auth.identities (id, user_id, provider, provider_id, identity_data, last_sign_in_at)
  values (gen_random_uuid(), u_admin, 'azure', 'gl23-admin', jsonb_build_object('custom_claims', jsonb_build_object('tid', tenant)), now()),
         (gen_random_uuid(), u_contrib, 'azure', 'gl23-contrib', jsonb_build_object('custom_claims', jsonb_build_object('tid', tenant)), now()),
         (gen_random_uuid(), u_viewer, 'azure', 'gl23-viewer', jsonb_build_object('custom_claims', jsonb_build_object('tid', other_tenant)), now());
  insert into public.organisation_members (organisation_id, profile_id, role) values (other_org, u_contrib, 'viewer');
  select id, workspace_id into v_project, v_ws from public.projects where organisation_id = org limit 1;
  assert v_project is not null, 'SETUP a project';

  -- 1. Off (default): a password session works as before.
  perform pg_temp.as_session(u_contrib, 'password');
  before_rows := pg_temp.visible_rows(org);
  assert before_rows > 0, 'off: password session reads the organisation';
  assert (select count(*) from public.my_microsoft_signin_blocks()) = 0, 'off: nothing blocked';
  perform pg_temp.as_session(u_contrib, 'oauth');
  other_rows := pg_temp.visible_rows(other_org);
  perform pg_temp.as_session(u_admin, 'password');
  admin_rows := pg_temp.visible_rows(org);
  -- control: the favourite insert used in section 3 works while the rule is off
  perform pg_temp.as_session(u_contrib, 'password');
  assert pg_temp.err(format($s$insert into public.user_favourites (organisation_id, profile_id, project_id)
    values (%L, %L, %L)$s$, org, u_contrib, v_project)) is null, 'off: favourite allowed';
  delete from public.user_favourites where profile_id = u_contrib and project_id = v_project;
  checks := checks + 2;

  -- 2. Switching on: refused from a password session, and with no tenant; allowed from a
  --    Microsoft session in the tenant. Demo organisations can't.
  perform pg_temp.as_session(u_admin, 'password');
  assert pg_temp.err(format('select public.set_microsoft_signin_required(%L, true)', org)) = 'microsoft_session_needed',
    'on refused from a password session';
  perform pg_temp.as_session(u_admin, 'oauth');
  perform pg_temp.as_postgres();
  delete from public.organisation_join_domains where id = v_tenant_row;
  perform pg_temp.as_session(u_admin, 'oauth');
  assert pg_temp.err(format('select public.set_microsoft_signin_required(%L, true)', org)) = 'entra_tenant_missing',
    'on refused without a tenant';
  perform pg_temp.as_postgres();
  insert into public.organisation_join_domains (organisation_id, kind, value, verified_via)
  values (org, 'entra_tenant', tenant, 'admin_microsoft_sign_in') returning id into v_tenant_row;
  update public.organisations set is_demo = true where id = org;
  perform pg_temp.as_session(u_admin, 'oauth');
  assert pg_temp.err(format('select public.set_microsoft_signin_required(%L, true)', org)) = '42501',
    'demo organisation refused';
  perform pg_temp.as_postgres();
  update public.organisations set is_demo = false where id = org;
  perform pg_temp.as_session(u_admin, 'oauth');
  perform public.set_microsoft_signin_required(org, true);
  checks := checks + 4;

  -- 3. On, password session: nothing visible in any table or view, writes refused, admin RPCs
  --    refused, and the blocked list names the organisation.
  foreach e in array array[u_admin::text, u_contrib::text, u_viewer::text] loop
    perform pg_temp.as_session(e::uuid, 'password');
    t := pg_temp.visible_tables(org);
    assert cardinality(t) = 0, 'on, password: visible in ' || array_to_string(t, ', ') || ' (' || e || ')';
    assert (select array_agg(organisation_id) from public.my_microsoft_signin_blocks()) = array[org],
      'on, password: blocked list names the organisation (' || e || ')';
    checks := checks + 2;
  end loop;
  perform pg_temp.as_session(u_contrib, 'password');
  assert pg_temp.err(format($s$insert into public.risks (organisation_id, workspace_id, project_id, title)
    values (%L, %L, %L, 'GL-23')$s$, org, v_ws, v_project)) is not null,
    'on, password: insert refused';
  -- Even a write RLS would allow by ownership alone is refused by the trigger: the person's own
  -- favourite (user_favourites has no read-only trigger; its insert policy uses my_org_ids).
  assert pg_temp.err(format($s$insert into public.user_favourites (organisation_id, profile_id, project_id)
    values (%L, %L, %L)$s$, org, u_contrib, v_project)) is not null,
    'on, password: favourite refused';
  checks := checks + 2;
  perform pg_temp.as_session(u_admin, 'password');
  assert pg_temp.err(format('select public.set_microsoft_signin_required(%L, false)', org)) = 'microsoft_signin_required',
    'on, password: switching off refused';
  assert pg_temp.err(format('select public.set_join_requests_enabled(%L, true)', org)) = 'microsoft_signin_required',
    'on, password: admin RPC refused';
  checks := checks + 3;

  -- Definer RPCs that read organisation_members themselves are stopped by the write trigger.
  perform pg_temp.as_postgres();
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated',
    'session_id', gen_random_uuid(), 'amr', json_build_array(json_build_object('method', 'password')))::text, true);
  execute 'set local role authenticated';
  assert pg_temp.err(format('select public.seed_sample_data(%L)', org)) is not null,
    'on, password: seed_sample_data refused';
  checks := checks + 1;

  -- 4. On, Microsoft session from the right tenant: unchanged.
  perform pg_temp.as_session(u_contrib, 'oauth');
  n := pg_temp.visible_rows(org);
  assert n = before_rows, format('on, Microsoft: sees %s rows, %s before', n, before_rows);
  assert (select count(*) from public.my_microsoft_signin_blocks()) = 0, 'on, Microsoft: nothing blocked';
  checks := checks + 2;

  -- 5. On, Microsoft session from another tenant: refused.
  perform pg_temp.as_session(u_viewer, 'oauth');
  t := pg_temp.visible_tables(org);
  assert cardinality(t) = 0, 'on, other tenant: visible in ' || array_to_string(t, ', ');
  checks := checks + 1;

  -- 6. The other organisation is unaffected for a person in both, whichever way they signed in.
  perform pg_temp.as_session(u_contrib, 'password');
  n := pg_temp.visible_rows(other_org);
  assert n = other_rows, format('other organisation: %s rows, %s before', n, other_rows);
  perform pg_temp.as_session(u_other_admin, 'password');
  assert pg_temp.visible_rows(other_org) > 0, 'other organisation admin unaffected';
  checks := checks + 2;

  -- 7. System reads (GL-17b claims, no session_id) still see the organisation, and the stored
  --    health matches the live reads.
  -- (compared with the admin's Microsoft session now: switching on added a settings row and an
  -- audit row since admin_rows was taken)
  perform pg_temp.as_session(u_admin, 'oauth');
  admin_rows := pg_temp.visible_rows(org);
  perform pg_temp.as_system_reader(u_admin);
  n := pg_temp.visible_rows(org);
  assert n = admin_rows, format('system read: %s rows, %s for the admin before', n, admin_rows);
  perform pg_temp.as_postgres();
  select count(*) into n from private.health_current_mismatches(org);
  assert n = 0, format('health_current_mismatches: %s', n);
  checks := checks + 2;

  -- 8. The last tenant can't be removed while the rule is on; it can after switching off.
  perform pg_temp.as_session(u_admin, 'oauth');
  assert pg_temp.err(format('select public.remove_join_domain(%L)', v_tenant_row)) = 'entra_tenant_required',
    'last tenant protected';
  perform public.set_microsoft_signin_required(org, false);
  perform public.remove_join_domain(v_tenant_row);
  checks := checks + 1;

  -- 9. Off again: the password session sees everything it did before.
  perform pg_temp.as_session(u_contrib, 'password');
  assert pg_temp.visible_rows(org) = before_rows, 'off again: access restored';
  checks := checks + 1;

  -- 10. Recovery as the owner (Chris in the SQL editor) is a system write.
  perform pg_temp.as_postgres();
  insert into public.organisation_join_domains (organisation_id, kind, value, verified_via)
  values (org, 'entra_tenant', tenant, 'admin_microsoft_sign_in');
  update public.organisation_join_settings set microsoft_signin_required = true where organisation_id = org;
  update public.organisation_join_settings set microsoft_signin_required = false where organisation_id = org;
  checks := checks + 1;

  raise notice 'microsoft_signin: % checks passed', checks;
end $$;

rollback;
