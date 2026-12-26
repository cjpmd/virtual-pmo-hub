-- GL-24 / GL-27 / GL-28 / GL-29: session rules (sign in again after N hours), two-step verification
-- for password sign-ins, the profile email lock, and sign-in event capture and admin reads.
-- Needs supabase/seed/reports_demo.sql. Rolled back.
--   supabase/tests/local/run.sh migrate && run.sh seed &&
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/access_rules.sql
begin;

-- A real sign-in session (auth.sessions row) started p_age ago, and claims as Supabase issues them.
create or replace function pg_temp.as_session(p_user uuid, p_method text, p_age interval default '1 minute',
                                              p_aal text default 'aal1') returns uuid language plpgsql as $$
declare
  v_session uuid := gen_random_uuid();
begin
  execute 'reset role';
  insert into auth.sessions (id, user_id, created_at, aal) values (v_session, p_user, now() - p_age, p_aal::auth.aal_level);
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', v_session, 'aal', p_aal,
    'amr', json_build_array(json_build_object('method', p_method, 'timestamp', extract(epoch from now() - p_age)::int))
  )::text, true);
  execute 'set local role authenticated';
  return v_session;
end $$;
-- Claims naming a session that no longer exists (signed out elsewhere).
create or replace function pg_temp.as_gone_session(p_user uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::int))
  )::text, true);
  execute 'set local role authenticated';
end $$;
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
  other_org constant uuid := 'd0000000-0000-4000-8000-000000000300';
  u_admin constant uuid := 'd0000000-0000-4000-8000-000000000002';
  u_contrib constant uuid := 'd0000000-0000-4000-8000-000000000003';
  u_viewer constant uuid := 'd0000000-0000-4000-8000-000000000005';
  u_other_admin constant uuid := 'd0000000-0000-4000-8000-000000000006';
  v_session uuid;
  v_project uuid;
  t text[];
  n bigint;
  r record;
  checks int := 0;
begin
  update public.organisations set is_demo = false where id = org;
  update public.organisation_subscriptions set plan = 'paid', status = 'active',
    current_period_end = now() + interval '30 days' where organisation_id = org;
  assert private.organisation_is_writable(org), 'SETUP organisation writable';
  select id into v_project from public.projects where organisation_id = org limit 1;

  -- 1. Session rules: admin RPC, guards.
  perform pg_temp.as_session(u_contrib, 'password');
  assert pg_temp.err(format('select public.set_session_rules(%L, 12, 60)', org)) = '42501', 'only admins set session rules';
  perform pg_temp.as_session(u_admin, 'password');
  assert pg_temp.err(format('select public.set_session_rules(%L, 0, 60)', org)) = 'session_max_hours_range', 'hours range';
  assert pg_temp.err(format('select public.set_session_rules(%L, 12, 2)', org)) = 'session_idle_minutes_range', 'idle range';
  perform public.set_session_rules(org, 12, 60);
  select * into r from public.org_session_settings(org);
  assert r.session_max_hours = 12 and r.session_idle_minutes = 60 and r.session_started_at is not null,
    'members read the session settings and their session start';
  checks := checks + 4;

  -- 2. Sign in again after 12 hours.
  perform pg_temp.as_session(u_contrib, 'password', '11 hours');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'an 11-hour-old session still opens the organisation';
  perform pg_temp.as_session(u_contrib, 'password', '13 hours');
  t := pg_temp.visible_tables(org);
  assert cardinality(t) = 0, '13-hour-old session: visible in ' || array_to_string(t, ', ');
  assert (select array_agg(reason) from public.my_access_blocks()) = array['session_expired'],
    'blocked list says the sign-in expired';
  assert pg_temp.err(format($s$insert into public.risks (organisation_id, workspace_id, project_id, title)
    select %L, workspace_id, id, 'GL-24' from (select %L::uuid as id, (select workspace_id from public.projects where id = %L) as workspace_id) x$s$,
    org, v_project, v_project)) is not null, 'expired session: write refused';
  -- Microsoft sign-ins are held to the same limit.
  perform pg_temp.as_session(u_contrib, 'oauth', '13 hours');
  assert cardinality(pg_temp.visible_tables(org)) = 0, 'an expired Microsoft session is refused too';
  -- A session that no longer exists (signed out elsewhere) is refused at once.
  perform pg_temp.as_gone_session(u_contrib);
  assert cardinality(pg_temp.visible_tables(org)) = 0, 'a signed-out session is refused';
  -- Other organisations are unaffected.
  perform pg_temp.as_session(u_other_admin, 'password', '13 hours');
  assert cardinality(pg_temp.visible_tables(other_org)) > 0, 'other organisation unaffected';
  -- System reads (no session_id) are unaffected.
  perform pg_temp.as_system_reader(u_admin);
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'system read unaffected';
  checks := checks + 8;

  -- 3. Two-step verification for password sign-ins.
  perform pg_temp.as_session(u_admin, 'password');
  assert pg_temp.err(format('select public.set_two_step_required(%L, true)', org)) = 'two_step_session_needed',
    'an admin on a plain password session can''t require two-step';
  perform pg_temp.as_session(u_admin, 'password', '1 minute', 'aal2');
  perform public.set_two_step_required(org, true);
  perform pg_temp.as_session(u_viewer, 'password');
  assert cardinality(pg_temp.visible_tables(org)) = 0, 'password without two-step refused';
  assert (select array_agg(reason) from public.my_access_blocks()) = array['two_step_required'], 'reason two_step_required';
  perform pg_temp.as_session(u_viewer, 'password', '1 minute', 'aal2');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'password with two-step allowed';
  perform pg_temp.as_session(u_viewer, 'oauth');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'Microsoft sign-in isn''t asked for a second code';
  -- The admin can switch it off from a session that meets it.
  perform pg_temp.as_session(u_admin, 'password', '1 minute', 'aal2');
  perform public.set_two_step_required(org, false);
  perform pg_temp.as_session(u_viewer, 'password');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'off again: password alone works';
  checks := checks + 7;

  -- 4. Switching the session rule off restores an old session.
  perform pg_temp.as_session(u_admin, 'password');
  perform public.set_session_rules(org, null, null);
  perform pg_temp.as_session(u_contrib, 'password', '30 hours');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'rules off: a 30-hour session works';
  assert (select count(*) from public.my_access_blocks()) = 0, 'rules off: nothing blocked';
  checks := checks + 2;

  -- 5. GL-27: the profile email can't be changed by its owner; the name can.
  perform pg_temp.as_session(u_contrib, 'password');
  assert pg_temp.err(format($s$update public.profiles set email = 'someone.else@example.com' where id = %L$s$, u_contrib)) = '42501',
    'profile email locked';
  assert pg_temp.err(format($s$update public.profiles set display_name = display_name where id = %L$s$, u_contrib)) is null,
    'display name still editable';
  assert pg_temp.err(format($s$update public.profiles set last_organisation_id = last_organisation_id where id = %L$s$, u_contrib)) is null,
    'organisation switch still works';
  checks := checks + 3;

  -- 6. GL-29: capture.
  perform pg_temp.as_postgres();
  delete from private.sign_in_events;
  insert into auth.sessions (id, user_id, ip, user_agent, aal)
  values ('a0000000-0000-4000-8000-000000000029', u_contrib, '203.0.113.7', 'GL-29 test browser', 'aal1');
  insert into auth.mfa_amr_claims (session_id, authentication_method) values ('a0000000-0000-4000-8000-000000000029', 'password');
  insert into auth.mfa_amr_claims (session_id, authentication_method) values ('a0000000-0000-4000-8000-000000000029', 'totp');
  delete from auth.sessions where id = 'a0000000-0000-4000-8000-000000000029';
  assert (select array_agg(event || ':' || coalesce(method, '') order by id) from private.sign_in_events
          where session_id = 'a0000000-0000-4000-8000-000000000029')
         = array['signed_in:password', 'step_up:totp', 'session_ended:'], 'sign-in, step-up and end recorded';
  assert (select host(ip) from private.sign_in_events where session_id = 'a0000000-0000-4000-8000-000000000029' limit 1) = '203.0.113.7',
    'IP recorded';
  -- Recording never blocks a sign-in: a claim whose session can't be read still inserts.
  alter table private.sign_in_events add constraint gl29_test_reject check (event <> 'signed_in') not valid;
  insert into auth.sessions (id, user_id) values ('a0000000-0000-4000-8000-000000000030', u_contrib);
  insert into auth.mfa_amr_claims (session_id, authentication_method) values ('a0000000-0000-4000-8000-000000000030', 'password');
  alter table private.sign_in_events drop constraint gl29_test_reject;
  checks := checks + 3;

  -- 7. GL-29: admin reads.
  insert into auth.mfa_factors (user_id, factor_type, status) values (u_viewer, 'totp', 'verified');
  perform pg_temp.as_session(u_admin, 'password');
  assert (select count(*) from public.org_sign_in_events(org, null, null) where profile_id = u_contrib) = 3,
    'admin sees a member''s events';
  assert (select two_step_enabled from public.org_member_security(org) where profile_id = u_viewer),
    'two-step shown for a member with a verified factor';
  assert not (select two_step_enabled from public.org_member_security(org) where profile_id = u_contrib),
    'no two-step for a member without one';
  perform pg_temp.as_session(u_contrib, 'password');
  assert (select count(*) from public.org_sign_in_events(org, null, null)) = 0, 'non-admins see no events';
  assert (select count(*) from public.org_member_security(org)) = 0, 'non-admins see no member security';
  perform pg_temp.as_session(u_other_admin, 'password');
  assert (select count(*) from public.org_sign_in_events(org, null, null)) = 0, 'another organisation''s admin sees nothing';
  assert (select count(*) from public.org_sign_in_events(other_org, null, null) where profile_id = u_contrib) = 0,
    'events of someone who isn''t a member aren''t shown';
  -- Events from before the person joined aren't shown.
  perform pg_temp.as_postgres();
  update private.sign_in_events set occurred_at = (select created_at - interval '1 day' from public.organisation_members
                                                   where organisation_id = org and profile_id = u_contrib)
  where session_id = 'a0000000-0000-4000-8000-000000000029' and event = 'signed_in';
  perform pg_temp.as_session(u_admin, 'password');
  assert (select count(*) from public.org_sign_in_events(org, null, null) where profile_id = u_contrib) = 2,
    'events before joining are hidden';
  checks := checks + 8;

  -- 8. Retention.
  perform pg_temp.as_postgres();
  insert into private.sign_in_events (profile_id, event, occurred_at) values (u_contrib, 'signed_in', now() - interval '14 months');
  assert private.prune_sign_in_events() = 1, 'events older than 13 months pruned';
  checks := checks + 1;

  -- 9. Someone who set up two-step owes the code in every organisation, whatever its own rule
  -- (20261226150000). u_viewer has a verified factor from section 7; the organisation has no rule on.
  assert not (select coalesce(bool_or(access_rules), false) from public.organisation_join_settings where organisation_id = org),
    'SETUP no organisation rule';
  perform pg_temp.as_session(u_viewer, 'password');
  t := pg_temp.visible_tables(org);
  assert cardinality(t) = 0, 'own two-step, code not entered: visible in ' || array_to_string(t, ', ');
  assert (select count(*) from public.organisations) = 0, 'no organisation is listed';
  assert (select bool_and(reason = 'two_step_required') and count(*) >= 1 from public.my_access_blocks()), 'the reason is two-step';
  assert (select count(*) from public.profiles) = 1, 'only their own profile';
  assert pg_temp.err(format($s$insert into public.user_favourites (organisation_id, profile_id, entity_type, entity_id)
    values (%L, %L, 'project', %L)$s$, org, u_viewer, v_project)) is not null, 'writes refused';
  perform pg_temp.as_session(u_viewer, 'magiclink');
  assert cardinality(pg_temp.visible_tables(org)) = 0, 'an emailed link owes the code too';
  perform pg_temp.as_session(u_viewer, 'password', '1 minute', 'aal2');
  assert cardinality(pg_temp.visible_tables(org)) > 0 and (select count(*) from public.my_access_blocks()) = 0, 'code entered: open';
  perform pg_temp.as_session(u_viewer, 'oauth');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'Microsoft sign-in unchanged';
  perform pg_temp.as_system_reader(u_viewer);
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'nightly readers unchanged';
  perform pg_temp.as_session(u_contrib, 'password');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'people without two-step unchanged';
  -- A contributor's write is refused with the reason, then allowed after the code.
  perform pg_temp.as_postgres();
  insert into auth.mfa_factors (user_id, factor_type, status) values (u_contrib, 'totp', 'unverified');
  perform pg_temp.as_session(u_contrib, 'password');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'a half-finished set-up blocks nobody';
  perform pg_temp.as_postgres();
  update auth.mfa_factors set status = 'verified' where user_id = u_contrib;
  perform pg_temp.as_session(u_contrib, 'password');
  update public.projects set name = name where id = v_project;
  get diagnostics n = row_count;
  assert n = 0, 'update touches nothing without the code';
  -- Lost phone: removing the factor restores access.
  perform pg_temp.as_postgres();
  delete from auth.mfa_factors where user_id = u_contrib;
  perform pg_temp.as_session(u_contrib, 'password');
  assert cardinality(pg_temp.visible_tables(org)) > 0, 'factor removed: open again';
  perform pg_temp.as_postgres();
  checks := checks + 14;

  raise notice 'access_rules: % checks passed', checks;
end $$;

rollback;
