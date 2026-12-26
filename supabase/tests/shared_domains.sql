-- GL-33 (migration 20261226190000_gl_33_shared_domains): email domains and Microsoft tenants shared
-- by many organisations never offer one of them to join. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/shared_domains.sql
begin;

create or replace function pg_temp.as_user(p_user uuid) returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'is_anonymous', false,
    'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::int))
  )::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.hint_of(p_user uuid, p_sql text) returns text
language plpgsql as $$
declare v_hint text;
begin
  perform pg_temp.as_user(p_user);
  begin
    execute p_sql;
    execute 'reset role';
    return 'ok';
  exception when others then
    get stacked diagnostics v_hint = pg_exception_hint;
    execute 'reset role';
    return coalesce(nullif(v_hint, ''), sqlstate);
  end;
end $$;

do $$
declare
  nhs_tenant constant text := '37c354b2-85b0-47f5-b222-07b48d774ee3';
  u_admin uuid := gen_random_uuid();   -- first trust, nhs.net and its tenant
  u_other uuid := gen_random_uuid();   -- another trust, nhs.net and the same tenant
  u_own uuid := gen_random_uuid();     -- a trust with its own domain
  u_mate uuid := gen_random_uuid();    -- colleague on that domain
  u uuid;
  v_org uuid;
  v_own uuid;
  v_domain text;
  n int;
  checks int := 0;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (u_admin, 'a.gl33@nhs.net', now()), (u_other, 'b.gl33@nhs.net', now()),
    (u_own, 'a@gl33trust.nhs.uk', now()), (u_mate, 'b@gl33trust.nhs.uk', now());
  foreach u in array array[u_admin, u_other] loop
    insert into auth.identities (id, user_id, provider, provider_id, identity_data, last_sign_in_at)
    values (gen_random_uuid(), u, 'azure', u::text,
            jsonb_build_object('sub', u, 'custom_claims', jsonb_build_object('tid', nhs_tenant)), now());
  end loop;

  perform pg_temp.as_user(u_admin);
  v_org := public.create_organisation(p_name => 'GL33 Trust', p_sector => 'public_sector');
  perform public.set_join_requests_enabled(v_org, true);
  perform pg_temp.as_user(u_own);
  v_own := public.create_organisation(p_name => 'GL33 Own domain', p_sector => 'public_sector');
  perform public.set_join_requests_enabled(v_own, true);
  execute 'reset role';

  -- 1. Every listed email domain is refused; a trust's own domain isn't.
  foreach v_domain in array array['nhs.net', 'nhs.scot', 'wales.nhs.uk', 'hscni.net'] loop
    update auth.users set email = 'a.gl33@' || v_domain where id = u_admin;
    assert pg_temp.hint_of(u_admin, format('select public.add_join_domain(%L, %L)', v_org, 'email_domain')) = 'shared_domain',
      v_domain || ' is refused';
    checks := checks + 1;
  end loop;
  update auth.users set email = 'a.gl33@nhs.net' where id = u_admin;
  assert pg_temp.hint_of(u_own, format('select public.add_join_domain(%L, %L)', v_own, 'email_domain')) = 'ok',
    'a trust''s own domain can be added';
  perform pg_temp.as_user(u_mate);
  assert (select array_agg(organisation_id) from public.find_joinable_organisations()) = array[v_own],
    'a colleague on the trust''s own domain finds it';
  execute 'reset role';
  checks := checks + 2;

  -- 2. The shared tenant can be added, but offers the organisation to nobody.
  assert pg_temp.hint_of(u_admin, format('select public.add_join_domain(%L, %L)', v_org, 'entra_tenant')) = 'ok',
    'the shared tenant can be added for Require Microsoft sign-in';
  -- As if nhs.net had been added before this package.
  insert into public.organisation_join_domains (organisation_id, kind, value, verified_via)
  values (v_org, 'email_domain', 'nhs.net', 'admin_email');
  perform pg_temp.as_user(u_other);
  select count(*) into n from public.find_joinable_organisations();
  assert n = 0, 'another nhs.net user is offered nothing, got ' || n;
  select count(*) into n from public.joinable_workspaces(v_org);
  assert n = 0, 'and sees no workspace names, got ' || n;
  execute 'reset role';
  assert pg_temp.hint_of(u_other, format('select public.request_to_join_team(%L)', v_org)) = '42501',
    'and can''t ask to join';
  checks := checks + 4;

  -- 3. Settings: an admin sees which entries are shared; nobody else does.
  perform pg_temp.as_user(u_admin);
  select count(*) into n from public.shared_join_domain_ids(v_org);
  assert n = 2, 'both shared entries are marked, got ' || n;
  perform pg_temp.as_user(u_own);
  select count(*) into n from public.shared_join_domain_ids(v_own);
  assert n = 0, 'an own domain isn''t marked';
  perform pg_temp.as_user(u_other);
  select count(*) into n from public.shared_join_domain_ids(v_org);
  assert n = 0, 'an outsider learns nothing';
  execute 'reset role';
  assert not has_function_privilege('anon', 'public.shared_join_domain_ids(uuid)', 'execute')
     and not has_function_privilege('authenticated', 'private.is_shared_identity(text, text)', 'execute')
     and not has_table_privilege('authenticated', 'private.shared_identity_domains', 'select'), 'closed as intended';
  checks := checks + 4;
  raise notice 'shared_domains: % checks passed', checks;
end $$;
rollback;
