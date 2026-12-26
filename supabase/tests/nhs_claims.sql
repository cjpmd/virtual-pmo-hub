-- GL-36 (migration 20261226210000_gl_36_nhs_claims): operators, deciding claims, the work handed to the edge
-- function, the monthly check and the merger notice. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/nhs_claims.sql
begin;

create or replace function pg_temp.as_user(p_user uuid, p_method text default 'password', p_aal text default 'aal1')
returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', p_aal,
    'amr', json_build_array(json_build_object('method', p_method, 'timestamp', extract(epoch from now())::int)))::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_system(p_role text default null) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', case when p_role is null then '' else json_build_object('role', p_role)::text end, true);
  if p_role is not null then execute format('set local role %I', p_role); end if;
end $$;
create or replace function pg_temp.hint_of(p_user uuid, p_sql text, p_method text default 'password', p_aal text default 'aal1')
returns text language plpgsql as $$
declare v_hint text;
begin
  perform pg_temp.as_user(p_user, p_method, p_aal);
  begin
    execute p_sql;
    perform pg_temp.as_system();
    return 'ok';
  exception when others then
    get stacked diagnostics v_hint = pg_exception_hint;
    perform pg_temp.as_system();
    return coalesce(nullif(v_hint, ''), sqlstate);
  end;
end $$;

do $$
declare
  u_op uuid := gen_random_uuid();
  u_first uuid := gen_random_uuid();
  u_second uuid := gen_random_uuid();
  u_join uuid := gen_random_uuid();
  v_leeds uuid; v_other uuid; v_claim uuid; v_claim2 uuid; v_req uuid;
  v jsonb; n int; t text; r record;
  v_jan timestamptz := timestamptz '2027-01-01 09:00 Europe/London';
  checks int := 0;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (u_op, 'op.gl36@example.com', now()), (u_first, 'first.gl36@nhs.net', now()),
    (u_second, 'second.gl36@nhs.net', now()), (u_join, 'join.gl36@nhs.net', now());
  insert into private.platform_operators (profile_id) values (u_op);

  -- 1. Who is an operator, and on what kind of sign-in.
  perform pg_temp.as_user(u_op);                      assert public.nhs_operator_access() = 'stronger_sign_in', 'password only';
  perform pg_temp.as_user(u_op, 'password', 'aal2');  assert public.nhs_operator_access() = 'ok', 'two-step';
  perform pg_temp.as_user(u_op, 'oauth');             assert public.nhs_operator_access() = 'ok', 'Microsoft';
  perform pg_temp.as_user(u_first, 'oauth', 'aal2');  assert public.nhs_operator_access() = 'none', 'anyone else';
  perform pg_temp.as_system();
  checks := checks + 4;

  perform pg_temp.as_user(u_first);
  v_leeds := public.create_nhs_organisation('RR8', 'Corporate PMO', '2026-11-10');
  perform pg_temp.as_system();
  select id into v_claim from private.nhs_claims where organisation_id = v_leeds;
  foreach t in array array['select * from public.operator_nhs_claims()', 'select * from public.operator_nhs_checks()',
                           format('select public.operator_decide_nhs_claim(%L, ''confirm'')', v_claim)] loop
    assert pg_temp.hint_of(u_first, t, 'oauth', 'aal2') = '42501', 'not an operator: ' || t;
    assert pg_temp.hint_of(u_op, t) = 'operator_sign_in', 'operator on a password alone: ' || t;
    checks := checks + 2;
  end loop;
  -- Nobody reaches the tables or the service functions directly.
  foreach t in array array['select * from private.platform_operators', 'insert into private.platform_operators values (auth.uid())',
                           'select * from private.nhs_directory_checks', 'select public.nhs_operator_work()',
                           'select public.record_nhs_directory_check(current_date, ''[]'')',
                           format('select public.mark_nhs_claim_notified(%L)', v_claim), 'select private.run_nhs_operator()',
                           'select private.close_nhs_organisation(''RR8'', ''{}'')'] loop
    assert pg_temp.hint_of(u_op, t, 'oauth', 'aal2') = '42501', 'closed: ' || t;
    checks := checks + 1;
  end loop;

  -- 2. The new claim is handed to the edge function once per ten minutes, then not at all once emailed.
  perform pg_temp.as_system('service_role');
  v := public.nhs_operator_work();
  assert v -> 'operators' = '["op.gl36@example.com"]' and jsonb_array_length(v -> 'claims') = 1
     and v #>> '{claims,0,nhs_name}' = 'Leeds Teaching Hospitals NHS Trust'
     and v #>> '{claims,0,claimed_by_email}' = 'first.gl36@nhs.net' and v -> 'check' = 'null', 'one claim to email: ' || v;
  assert jsonb_array_length(public.nhs_operator_work() -> 'claims') = 0, 'not again straight away';
  perform pg_temp.as_system();
  update private.nhs_claims set notify_tried_at = now() - interval '11 minutes' where id = v_claim;
  perform pg_temp.as_system('service_role');
  assert jsonb_array_length(public.nhs_operator_work() -> 'claims') = 1, 'again after ten minutes, when it wasn''t sent';
  perform public.mark_nhs_claim_notified(v_claim);
  perform pg_temp.as_system();
  update private.nhs_claims set notify_tried_at = null where id = v_claim;
  assert jsonb_array_length(public.nhs_operator_work() -> 'claims') = 0, 'never after it was sent';
  update private.nhs_claims set notified_at = null, notify_attempts = 5 where id = v_claim;
  assert jsonb_array_length(public.nhs_operator_work() -> 'claims') = 0, 'gives up after five tries';
  checks := checks + 5;

  -- 3. Deciding.
  perform pg_temp.as_user(u_op, 'oauth');
  select * into r from public.operator_nhs_claims();
  assert r.status = 'unconfirmed' and r.claimed_by_email = 'first.gl36@nhs.net' and r.members = 1 and r.workspaces = 1 and r.writable, 'the list';
  perform public.operator_decide_nhs_claim(v_claim, 'confirm', null, ' Rang switchboard ');
  perform pg_temp.as_system();
  select * into r from private.nhs_claims where id = v_claim;
  assert r.status = 'confirmed' and r.decided_by = u_op and r.decided_at is not null and r.note = 'Rang switchboard' and r.notified_at is not null, 'confirmed';
  assert exists (select 1 from public.audit_log where organisation_id = v_leeds and detail ->> 'event' = 'nhs.claim_confirmed'), 'audited';
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''delete'')', v_claim), 'oauth') = '22023', 'only the three';
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''confirm'')', gen_random_uuid()), 'oauth') = 'P0002', 'unknown claim';
  checks := checks + 5;

  -- 4. Releasing, on a lapsed organisation with sign-in rules and a request waiting.
  perform pg_temp.as_user(u_join);
  v_req := public.request_to_join_nhs('RR8', null, null, 'Surgery');
  perform pg_temp.as_system();
  update public.organisation_subscriptions set trial_ends_at = now() - interval '1 day' where organisation_id = v_leeds;
  update public.organisation_join_settings set session_max_hours = 1 where organisation_id = v_leeds;
  select count(*) into n from public.organisation_members where organisation_id = v_leeds;
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''release'')', v_claim), 'oauth') = 'ok', 'release works on a lapsed organisation';
  assert (select status from private.nhs_claims where id = v_claim) = 'released', 'released';
  assert exists (select 1 from public.organisations where id = v_leeds)
     and (select count(*) from public.organisation_members where organisation_id = v_leeds) = n, 'nothing deleted';
  perform private.run_nhs_operator();
  assert (select status from public.organisation_join_requests where id = v_req) = 'withdrawn', 'the waiting request is withdrawn';
  assert exists (select 1 from public.audit_log where entity_id = v_req and detail ->> 'reason' = 'nhs_claim_released'), 'and audited';
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''release'')', v_claim), 'oauth') = 'nhs_claim_released', 'not twice';
  checks := checks + 6;

  -- 5. Someone else can be first now; the released claim can't come back while they hold the place.
  perform pg_temp.as_user(u_second);
  v_other := public.create_nhs_organisation('RR8', 'Digital', '2026-11-10');
  perform pg_temp.as_system();
  select id into v_claim2 from private.nhs_claims where organisation_id = v_other;
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''confirm'')', v_claim), 'oauth') = 'nhs_place_taken', 'place taken';
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''move'', ''NOPE'')', v_claim2), 'oauth') = 'nhs_org_unknown', 'unknown target';
  perform pg_temp.as_user(u_op, 'oauth');
  perform public.operator_decide_nhs_claim(v_claim2, 'move', 'RCB');
  perform public.operator_decide_nhs_claim(v_claim, 'confirm');
  perform pg_temp.as_system();
  assert (select nhs_key || status from private.nhs_claims where id = v_claim2) = 'RCBconfirmed', 'moved';
  assert (select status from private.nhs_claims where id = v_claim) = 'confirmed', 'put back once the place is free';
  assert exists (select 1 from public.audit_log where organisation_id = v_other and detail ->> 'event' = 'nhs.claim_moved'
                 and detail ->> 'from_nhs_key' = 'RR8' and detail ->> 'nhs_key' = 'RCB'), 'move audited';
  assert pg_temp.hint_of(u_op, format('select public.operator_decide_nhs_claim(%L, ''move'', ''RR8'')', v_claim2), 'oauth') = 'nhs_place_taken', 'not onto a held place';
  checks := checks + 6;

  -- 6. A request to an organisation that still holds a place is left alone.
  update public.organisation_subscriptions set trial_ends_at = now() + interval '10 days' where organisation_id = v_other;
  perform pg_temp.as_user(u_join);
  v_req := public.request_to_join_nhs('RCB', null, null, 'Surgery');
  perform pg_temp.as_system();
  perform private.run_nhs_operator();
  assert (select status from public.organisation_join_requests where id = v_req) = 'pending', 'left alone';
  checks := checks + 1;

  -- 7. Mergers.
  begin perform private.close_nhs_organisation('RCB', array['RCB']); assert false; exception when invalid_parameter_value then null; end;
  begin perform private.close_nhs_organisation('RCB', array['NOPE']); assert false; exception when invalid_parameter_value then null; end;
  perform pg_temp.as_user(u_second);
  assert not exists (select 1 from public.nhs_merger_notice(v_other)), 'no notice before';
  perform pg_temp.as_system();
  perform private.close_nhs_organisation('RCB', array['RWA']);
  perform pg_temp.as_user(u_second);
  select * into r from public.nhs_merger_notice(v_other);
  assert r.nhs_name like 'York%' and r.successors = array[(select x.name from public.nhs_directory_list() x where x.key = 'RWA')], 'the admin sees it';
  assert not exists (select 1 from public.nhs_directory_list() where key = 'RCB'), 'closed: gone from sign-up';
  perform pg_temp.as_user(u_first);
  assert not exists (select 1 from public.nhs_merger_notice(v_other)), 'another organisation''s admin doesn''t';
  perform pg_temp.as_user(u_op, 'oauth');
  perform public.operator_decide_nhs_claim(v_claim2, 'move', 'RWA');
  perform pg_temp.as_user(u_second);
  assert not exists (select 1 from public.nhs_merger_notice(v_other)), 'gone once moved';
  perform pg_temp.as_system();
  update private.nhs_directory set checked_at = date '2026-12-26';
  checks := checks + 7;

  -- 8. When the monthly check is due.
  assert not private.nhs_check_due(timestamptz '2026-12-31 12:00 Europe/London'), 'not in the month it was loaded';
  assert not private.nhs_check_due(timestamptz '2027-01-01 07:59 Europe/London'), 'not before 08:00';
  assert private.nhs_check_due(v_jan) and private.nhs_check_due(v_jan + interval '9 days'), 'due, and stays due';
  insert into private.nhs_directory_checks (ran_at, since, error) values (v_jan, '2026-12-26', 'Register didn''t answer');
  assert not private.nhs_check_due(v_jan + interval '30 minutes') and private.nhs_check_due(v_jan + interval '1 hour'), 'a failure is retried after an hour';
  insert into private.nhs_directory_checks (ran_at, since, error) select v_jan + i * interval '1 hour', '2026-12-26', 'x' from generate_series(1, 4) i;
  assert not private.nhs_check_due(v_jan + interval '3 days'), 'five tries a month';
  update private.nhs_directory_checks set error = null where ran_at = v_jan;
  assert not private.nhs_check_due(v_jan + interval '9 days'), 'done for the month';
  assert private.nhs_check_due(timestamptz '2027-07-01 08:30 Europe/London'), 'due next month, in summer time';
  checks := checks + 7;

  -- 9. Codes: nothing that had one lost it, and they are still unique.
  assert (select count(*) from private.nhs_directory) = 284, '284 organisations';
  assert not exists (select 1 from private.nhs_directory where ods_code is null and not (nation = 'scotland' and kind = 'national_body'))
     and (select count(*) from private.nhs_directory where ods_code is null) = 7, 'only Scotland''s national bodies have no code';
  assert (select nhs_key from private.nhs_claims where id = v_claim) = 'RR8', 'keys unchanged';
  checks := checks + 3;

  -- 10. No operators: nothing is handed out or attempted.
  delete from private.platform_operators;
  update private.nhs_claims set notified_at = null, notify_attempts = 0, notify_tried_at = null, status = 'unconfirmed';
  assert jsonb_array_length(public.nhs_operator_work() -> 'claims') = 0 and private.run_nhs_operator() is null
     and (select max(notify_attempts) from private.nhs_claims) = 0, 'quiet without an operator';
  checks := checks + 1;
  raise notice 'nhs_claims: % checks passed', checks;
end $$;
rollback;
