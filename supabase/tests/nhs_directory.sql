-- GL-34 (migration 20261226200000_gl_34_nhs_directory): the NHS directory, being the first from an NHS
-- organisation, and asking to join one. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/nhs_directory.sql
begin;

create or replace function pg_temp.as_user(p_user uuid, p_anon boolean default false) returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'is_anonymous', p_anon,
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
  u_first uuid := gen_random_uuid();
  u_second uuid := gen_random_uuid();
  u_home uuid := gen_random_uuid();     -- gmail
  u_fake uuid := gen_random_uuid();     -- evilnhs.net
  u_unconf uuid := gen_random_uuid();   -- nhs.net, not confirmed
  u_own uuid := gen_random_uuid();      -- a trust's own domain
  v_org uuid;
  v_ws uuid;
  v_req uuid;
  v_row record;
  n int;
  checks int := 0;
  k text;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (u_first, 'first.gl34@nhs.net', now()), (u_second, 'second.gl34@nhs.net', now()),
    (u_home, 'home.gl34@gmail.com', now()), (u_fake, 'x.gl34@evilnhs.net', now()),
    (u_unconf, 'u.gl34@nhs.net', null), (u_own, 'o.gl34@leedsth.nhs.uk', now());

  -- 1. The list itself.
  assert (select count(*) from private.nhs_directory) = 284, '284 organisations';
  assert (select count(*) from private.nhs_directory where nation = 'england'
          and kind in ('trust', 'foundation_trust', 'ambulance_trust')) = 202, '202 English trusts';
  assert (select count(*) from private.nhs_directory where kind = 'icb') = 36, '36 ICBs';
  assert not exists (select 1 from private.nhs_directory where nation = 'england'
          and kind <> 'national_body' and ods_code is null), 'every English trust and ICB has its code';
  checks := checks + 4;

  -- 2. Who counts as NHS.
  foreach k in array array['nhs.net', 'leedsth.nhs.uk', 'ggc.scot.nhs.uk', 'nhs.scot', 'wales.nhs.uk', 'belfasttrust.hscni.net'] loop
    update auth.users set email = 'own.gl34@' || k where id = u_own;
    perform pg_temp.as_user(u_own);
    execute 'reset role';
    assert private.caller_has_nhs_email(), k || ' is an NHS address';
    checks := checks + 1;
  end loop;
  update auth.users set email = 'o.gl34@leedsth.nhs.uk' where id = u_own;
  foreach v_req in array array[u_home, u_fake, u_unconf] loop
    assert pg_temp.hint_of(v_req, $c$select public.create_nhs_organisation('RR8', 'PMO', '2026-11-10')$c$) = 'nhs_email_required',
      'not an NHS address: refused';
    checks := checks + 1;
  end loop;

  -- 3. Being the first.
  assert pg_temp.hint_of(u_first, $c$select public.create_nhs_organisation('NOPE', 'PMO', '2026-11-10')$c$) = 'nhs_org_unknown', 'unknown key';
  assert pg_temp.hint_of(u_first, $c$select public.create_nhs_organisation('RR8', ' ', '2026-11-10')$c$) = 'workspace_name_length', 'team name needed';
  assert pg_temp.hint_of(u_first, $c$select public.create_nhs_organisation('RR8', 'PMO', 'x')$c$) = 'bad_terms_version', 'terms needed';
  assert not exists (select 1 from private.nhs_claims) and not exists (select 1 from public.organisations where name = 'Leeds Teaching Hospitals NHS Trust'),
    'a refusal leaves nothing behind';
  perform pg_temp.as_user(u_first);
  v_org := public.create_nhs_organisation('RR8', '  Corporate   PMO ', '2026-11-10');
  execute 'reset role';
  select o.name, o.region, o.settings ->> 'pack' as pack, o.settings ->> 'sector' as sector,
         o.settings #>> '{regional,financialYearStartMonth}' as fy, o.settings #>> '{regional,baseCurrency}' as ccy
    into v_row from public.organisations o where o.id = v_org;
  assert v_row.name = 'Leeds Teaching Hospitals NHS Trust' and v_row.region = 'uk' and v_row.pack = 'nhs'
     and v_row.sector = 'public_sector' and v_row.fy = '4' and v_row.ccy = 'GBP', 'NHS defaults: ' || v_row::text;
  assert (select array_agg(name) from public.workspaces where organisation_id = v_org) = array['Corporate PMO'], 'one tidy workspace';
  assert private.module_enabled(v_org, 'efficiency'), 'NHS modules on';
  assert private.org_risk_matrix(v_org) ->> 'key' = 'nhs_5x5', 'NHS risk register';
  assert exists (select 1 from public.terms_acceptances where organisation_id = v_org and profile_id = u_first and method = 'organisation_setup'), 'terms recorded';
  assert (select plan from public.organisation_subscriptions where organisation_id = v_org) = 'trial', 'the usual trial';
  assert (select role from public.organisation_members where organisation_id = v_org and profile_id = u_first) = 'admin', 'they are the admin';
  assert (select status from private.nhs_claims where organisation_id = v_org) = 'unconfirmed', 'waiting to be confirmed';
  checks := checks + 12;

  -- 4. One ORMO organisation per NHS organisation, and a limit on unchecked claims.
  assert pg_temp.hint_of(u_second, $c$select public.create_nhs_organisation('RR8', 'Digital', '2026-11-10')$c$) = 'nhs_org_exists', 'the second is told it exists';
  assert pg_temp.hint_of(u_first, $c$select public.create_nhs_organisation('RCF', 'PMO', '2026-11-10')$c$) = 'ok', 'a second claim is allowed';
  assert pg_temp.hint_of(u_first, $c$select public.create_nhs_organisation('RBS', 'PMO', '2026-11-10')$c$) = 'nhs_claim_limit', 'a third unchecked one isn''t';
  update private.nhs_claims set status = 'confirmed', decided_at = now() where claimed_by = u_first;
  assert pg_temp.hint_of(u_first, $c$select public.create_nhs_organisation('RBS', 'PMO', '2026-11-10')$c$) = 'ok', 'allowed once the others are confirmed';
  checks := checks + 4;

  -- 5. What people see.
  perform pg_temp.as_user(u_second);
  select count(*) into n from public.nhs_directory_list();
  assert n = 284, 'the whole list, got ' || n;
  select * into v_row from public.nhs_directory_list() where key = 'RR8';
  assert v_row.on_ormo and v_row.takes_requests and v_row.confirmed and not v_row.is_member and v_row.request_status is null, 'Leeds is on ORMO: ' || v_row::text;
  assert not (select on_ormo from public.nhs_directory_list() where key = 'R0A'), 'Manchester isn''t';
  assert (select array_agg(name) from public.nhs_joinable_workspaces('RR8')) = array['Corporate PMO'], 'its teams';
  perform pg_temp.as_user(u_first);
  assert (select is_member from public.nhs_directory_list() where key = 'RR8'), 'the first person is a member';
  perform pg_temp.as_user(u_home);
  select count(*), count(on_ormo) + count(takes_requests) + count(confirmed) + count(is_member) + count(request_status) as told
    into v_row from public.nhs_directory_list();
  assert v_row.count = 284 and v_row.told = 0, 'a personal address sees names only';
  assert not exists (select 1 from public.nhs_joinable_workspaces('RR8')), 'and no teams';
  perform pg_temp.as_user(u_second, true);
  assert not exists (select 1 from public.nhs_directory_list()), 'a demo guest sees nothing';
  execute 'reset role';
  checks := checks + 8;

  -- 6. Asking to join: always a request, never membership.
  select id into v_ws from public.workspaces where organisation_id = v_org;
  assert pg_temp.hint_of(u_home, $c$select public.request_to_join_nhs('RR8')$c$) = 'nhs_email_required', 'not from a personal address';
  assert pg_temp.hint_of(u_second, $c$select public.request_to_join_nhs('R0A')$c$) = 'nhs_org_not_on_ormo', 'not on ORMO yet';
  assert pg_temp.hint_of(u_first, $c$select public.request_to_join_nhs('RR8')$c$) = 'already_member', 'already in';
  assert pg_temp.hint_of(u_second, format($c$select public.request_to_join_nhs('RR8', 'Hi', %L, 'Surgery')$c$, v_ws)) = 'workspace_choice', 'one team, not two';
  assert pg_temp.hint_of(u_second, $c$select public.request_to_join_nhs('RR8', 'Hi', null, 'corporate pmo')$c$) = 'workspace_name_taken', 'a new team needs its own name';
  perform pg_temp.as_user(u_second);
  v_req := public.request_to_join_nhs('RR8', 'Hi', v_ws);
  execute 'reset role';
  select matched_by, nhs_key, status, workspace_id into v_row from public.organisation_join_requests where id = v_req;
  assert v_row.matched_by = 'email_domain' and v_row.nhs_key = 'RR8' and v_row.status = 'pending' and v_row.workspace_id = v_ws, 'the request';
  assert not exists (select 1 from public.organisation_members where organisation_id = v_org and profile_id = u_second), 'not a member yet';
  assert pg_temp.hint_of(u_second, $c$select public.request_to_join_nhs('RR8')$c$) = 'join_request_pending', 'only once';
  perform pg_temp.as_user(u_second);
  assert (select request_status from public.nhs_directory_list() where key = 'RR8') = 'pending', 'shown as waiting';
  assert not exists (select 1 from public.organisations where id = v_org), 'and sees nothing of the organisation';
  execute 'reset role';
  assert (public.claim_join_request_notification(v_req, u_second) ->> 'via_nhs_directory')::boolean, 'the email can say how they found it';
  checks := checks + 11;
  perform pg_temp.as_user(u_first);
  perform public.decide_join_request(v_req, true, 'viewer', array[v_ws]);
  execute 'reset role';
  assert exists (select 1 from public.workspace_members where workspace_id = v_ws and profile_id = u_second), 'an admin lets them in';
  checks := checks + 1;

  -- 7. Requests off, read-only, archived teams, released claims.
  insert into public.workspaces (organisation_id, name, archived_at) values (v_org, 'Old team', now());
  perform pg_temp.as_user(u_own);
  assert not exists (select 1 from public.nhs_joinable_workspaces('RR8') where name = 'Old team'), 'archived teams aren''t offered';
  execute 'reset role';
  update public.organisation_join_settings set requests_enabled = false where organisation_id = v_org;
  assert pg_temp.hint_of(u_own, $c$select public.request_to_join_nhs('RR8')$c$) = 'nhs_requests_off', 'requests switched off';
  perform pg_temp.as_user(u_own);
  assert not exists (select 1 from public.nhs_joinable_workspaces('RR8')), 'and no team names';
  execute 'reset role';
  update public.organisation_join_settings set requests_enabled = true where organisation_id = v_org;
  update public.organisation_subscriptions set trial_ends_at = now() - interval '1 day' where organisation_id = v_org;
  assert pg_temp.hint_of(u_own, $c$select public.request_to_join_nhs('RR8')$c$) = 'nhs_requests_off', 'a lapsed organisation takes none';
  update private.nhs_claims set status = 'released', decided_at = now() where organisation_id = v_org;
  assert pg_temp.hint_of(u_own, $c$select public.create_nhs_organisation('RR8', 'Digital', '2026-11-10')$c$) = 'ok', 'a released place can be taken';
  assert exists (select 1 from public.organisations where id = v_org), 'and the first organisation is untouched';
  checks := checks + 6;

  -- 8. Three requests waiting at most.
  insert into auth.users (id, email, email_confirmed_at) values (u_unconf, 'x', now()) on conflict (id) do update set email_confirmed_at = now();
  perform pg_temp.as_user(u_unconf);
  perform public.create_nhs_organisation('R0A', 'PMO', '2026-11-10');
  execute 'reset role';
  foreach k in array array['RCF', 'RBS', 'RR8'] loop
    assert pg_temp.hint_of(u_second, format('select public.request_to_join_nhs(%L)', k)) = 'ok', k || ' asked';
  end loop;
  assert pg_temp.hint_of(u_second, $c$select public.request_to_join_nhs('R0A')$c$) = 'nhs_request_limit', 'a fourth waits';
  checks := checks + 4;

  -- 9. Closed to everyone but the functions above.
  foreach k in array array['private.nhs_directory', 'private.nhs_claims', 'private.nhs_email_domains'] loop
    assert not has_table_privilege('authenticated', k, 'select') and not has_table_privilege('anon', k, 'select'), k || ' is closed';
    checks := checks + 1;
  end loop;
  foreach k in array array['public.nhs_directory_list()', 'public.create_nhs_organisation(text,text,text)',
                           'public.nhs_joinable_workspaces(text)', 'public.request_to_join_nhs(text,text,uuid,text)'] loop
    assert not has_function_privilege('anon', k, 'execute') and has_function_privilege('authenticated', k, 'execute'), k;
    checks := checks + 1;
  end loop;
  assert not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'private' and p.proname in ('make_join_request', 'caller_has_nhs_email', 'assert_nhs_email', 'nhs_organisation', 'nhs_takes_requests')
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 'helpers closed';
  checks := checks + 1;
  raise notice 'nhs_directory: % checks passed', checks;
end $$;
rollback;
