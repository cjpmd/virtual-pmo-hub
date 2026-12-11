-- GL-32 (migration 20261211110000_gl_32_join_team_choice): asking to join with a team. A person on
-- an organisation's join domain lists its workspaces, asks for one or names a new one, and an admin
-- approves into it or creates it. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/join_team_choice.sql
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

-- Runs p_sql as p_user and returns the error hint (or 'ok').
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
  u_admin uuid := gen_random_uuid();
  u_a uuid := gen_random_uuid();      -- asks for the existing workspace
  u_b uuid := gen_random_uuid();      -- asks for a new workspace
  u_c uuid := gen_random_uuid();      -- old request_to_join, no team
  u_d uuid := gen_random_uuid();      -- asks for a name that is taken before approval
  u_out uuid := gen_random_uuid();    -- another domain
  v_org uuid;
  v_ws uuid;
  v_archived uuid;
  v_new uuid;
  v_req public.organisation_join_requests;
  v_claim jsonb;
  v_count int;
  checks int := 0;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (u_admin, 'admin@acme-gl32.example', now()),
    (u_a, 'a@acme-gl32.example', now()),
    (u_b, 'b@acme-gl32.example', now()),
    (u_c, 'c@acme-gl32.example', now()),
    (u_d, 'd@acme-gl32.example', now()),
    (u_out, 'x@other-gl32.example', now());

  perform pg_temp.as_user(u_admin);
  v_org := public.create_organisation(p_name => 'Acme GL32', p_sector => 'general');
  perform public.set_join_requests_enabled(v_org, true);
  perform public.add_join_domain(v_org, 'email_domain');
  execute 'reset role';
  select w.id into v_ws from public.workspaces w where w.organisation_id = v_org order by w.created_at limit 1;
  update public.workspaces set name = 'DTS' where id = v_ws;
  insert into public.workspaces (organisation_id, name) values (v_org, 'Old team') returning id into v_archived;
  update public.workspaces set archived_at = now() where id = v_archived;

  -- 1. Listing workspaces: only to people who may ask to join, only active ones.
  perform pg_temp.as_user(u_a);
  select count(*) into v_count from public.joinable_workspaces(v_org);
  assert v_count = 1, 'one active workspace listed, got ' || v_count;
  assert (select name from public.joinable_workspaces(v_org)) = 'DTS', 'lists DTS';
  perform pg_temp.as_user(u_out);
  assert not exists (select 1 from public.joinable_workspaces(v_org)), 'outsider sees no workspaces';
  execute 'reset role';
  checks := checks + 3;

  -- 2. Asking: refusals.
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, %L, 'New')$q$, v_org, v_ws))
    = 'workspace_choice', 'both choices refused';
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, v_archived))
    = 'workspace_unavailable', 'archived workspace refused';
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, gen_random_uuid()))
    = 'workspace_unavailable', 'unknown workspace refused';
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, null, '  dts ')$q$, v_org))
    = 'workspace_name_taken', 'existing name (any case) refused';
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, null, 'old TEAM')$q$, v_org))
    = 'workspace_name_taken', 'archived workspace name refused';
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, null, 'x')$q$, v_org))
    = 'workspace_name_length', 'one-character name refused';
  assert pg_temp.hint_of(u_out, format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, v_ws))
    = '42501', 'outsider refused';
  checks := checks + 7;

  -- 3. Asking: an existing workspace, a new one (name tidied), and the 2.1 call with no team.
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, 'Hi', %L)$q$, v_org, v_ws)) = 'ok', 'A asks for DTS';
  assert pg_temp.hint_of(u_a, format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, v_ws))
    = 'join_request_pending', 'second request refused';
  assert pg_temp.hint_of(u_b, format($q$select public.request_to_join_team(%L, null, null, '  Corporate   PMO ')$q$, v_org)) = 'ok', 'B asks for a new workspace';
  assert pg_temp.hint_of(u_c, format($q$select public.request_to_join(%L, 'old call')$q$, v_org)) = 'ok', 'C uses request_to_join';
  assert pg_temp.hint_of(u_d, format($q$select public.request_to_join_team(%L, null, null, 'Estates')$q$, v_org)) = 'ok', 'D asks for Estates';
  select * into v_req from public.organisation_join_requests where profile_id = u_a;
  assert v_req.workspace_id = v_ws and v_req.new_workspace_name is null and v_req.message = 'Hi', 'A stored';
  select * into v_req from public.organisation_join_requests where profile_id = u_b;
  assert v_req.new_workspace_name = 'Corporate PMO' and v_req.workspace_id is null, 'B stored, name tidied: ' || coalesce(v_req.new_workspace_name, '∅');
  select * into v_req from public.organisation_join_requests where profile_id = u_c;
  assert v_req.workspace_id is null and v_req.new_workspace_name is null and v_req.message = 'old call', 'C stored without a team';
  assert exists (select 1 from public.audit_log l where l.entity_id = (select id from public.organisation_join_requests where profile_id = u_b)
                 and l.action = 'join_request.created' and l.detail ->> 'new_workspace_name' = 'Corporate PMO'), 'audit names the team';
  checks := checks + 9;

  -- 4. The requester reads their own request's team; the admins' email gets the names.
  perform pg_temp.as_user(u_b);
  assert (select new_workspace_name from public.organisation_join_requests where profile_id = u_b) = 'Corporate PMO', 'B reads own request';
  execute 'reset role';
  v_claim := public.claim_join_request_notification((select id from public.organisation_join_requests where profile_id = u_a), u_a);
  assert v_claim ->> 'workspace_name' = 'DTS' and v_claim -> 'new_workspace_name' = 'null'::jsonb, 'claim names DTS';
  v_claim := public.claim_join_request_notification((select id from public.organisation_join_requests where profile_id = u_b), u_b);
  assert v_claim ->> 'new_workspace_name' = 'Corporate PMO' and v_claim -> 'workspace_name' = 'null'::jsonb, 'claim names the new workspace';
  checks := checks + 3;

  -- 5. Approving a new workspace: admins only.
  assert pg_temp.hint_of(u_b, format($q$select public.approve_join_request_new_workspace(%L)$q$,
    (select id from public.organisation_join_requests where profile_id = u_b))) <> 'ok', 'requester cannot approve';
  assert pg_temp.hint_of(u_out, format($q$select public.approve_join_request_new_workspace(%L)$q$,
    (select id from public.organisation_join_requests where profile_id = u_b))) <> 'ok', 'outsider cannot approve';
  checks := checks + 2;

  perform pg_temp.as_user(u_admin);
  v_new := public.approve_join_request_new_workspace((select id from public.organisation_join_requests where profile_id = u_b));
  execute 'reset role';
  assert (select name from public.workspaces where id = v_new) = 'Corporate PMO', 'workspace created';
  assert (select role from public.organisation_members where organisation_id = v_org and profile_id = u_b) = 'viewer', 'B is an organisation viewer';
  assert (select role from public.workspace_members where workspace_id = v_new and profile_id = u_b) = 'admin', 'B is the new workspace''s admin';
  assert not exists (select 1 from public.workspace_members where workspace_id = v_ws and profile_id = u_b), 'B is not in DTS';
  select * into v_req from public.organisation_join_requests where profile_id = u_b;
  assert v_req.status = 'approved' and v_req.created_workspace_id = v_new and v_req.decided_role = 'viewer', 'request approved';
  assert (select last_organisation_id from public.profiles where id = u_b) = v_org, 'B opens the organisation next';
  assert private.is_paid_member(v_org, u_b), 'the manager role uses a paid seat';
  perform pg_temp.as_user(u_b);
  assert private.workspace_role(v_new) = 'admin', 'B acts as its admin';
  assert private.workspace_role(v_ws) is null, 'B has no role in DTS';
  execute 'reset role';
  assert pg_temp.hint_of(u_admin, format($q$select public.approve_join_request_new_workspace(%L)$q$, v_req.id))
    = 'join_request_decided', 'approving twice refused';
  checks := checks + 10;

  -- 6. A name taken since the request: refused, then approved under another name, with DTS too.
  insert into public.workspaces (organisation_id, name) values (v_org, 'ESTATES');
  assert pg_temp.hint_of(u_admin, format($q$select public.approve_join_request_new_workspace(%L)$q$,
    (select id from public.organisation_join_requests where profile_id = u_d))) = 'workspace_name_taken', 'taken name refused at approval';
  perform pg_temp.as_user(u_admin);
  v_new := public.approve_join_request_new_workspace((select id from public.organisation_join_requests where profile_id = u_d),
                                                     'contributor', 'Estates PMO', array[v_ws]);
  execute 'reset role';
  assert (select name from public.workspaces where id = v_new) = 'Estates PMO', 'admin renamed the new workspace';
  assert (select role from public.workspace_members where workspace_id = v_new and profile_id = u_d) = 'admin', 'D is its admin';
  assert (select role from public.workspace_members where workspace_id = v_ws and profile_id = u_d) = 'contributor', 'D contributes in DTS';
  assert (select role from public.organisation_members where organisation_id = v_org and profile_id = u_d) = 'contributor', 'D org role';
  checks := checks + 5;

  -- 7. The existing-workspace request still goes through decide_join_request.
  perform pg_temp.as_user(u_admin);
  perform public.decide_join_request((select id from public.organisation_join_requests where profile_id = u_a), true, 'viewer', array[v_ws]);
  execute 'reset role';
  assert (select role from public.workspace_members where workspace_id = v_ws and profile_id = u_a) = 'viewer', 'A joined DTS';
  checks := checks + 1;

  -- 8. Approved as PMO, they are still the new workspace's admin.
  delete from public.organisation_join_requests where profile_id = u_c;
  assert pg_temp.hint_of(u_c, format($q$select public.request_to_join_team(%L, null, null, 'Finance')$q$, v_org)) = 'ok', 'C asks again';
  perform pg_temp.as_user(u_admin);
  v_new := public.approve_join_request_new_workspace((select id from public.organisation_join_requests where profile_id = u_c), 'pmo');
  execute 'reset role';
  assert (select role from public.workspace_members where workspace_id = v_new and profile_id = u_c) = 'admin', 'team lead is admin of the new workspace';
  checks := checks + 2;

  -- 8b. The approval email: claimed once, by an admin of the organisation, with the team names.
  assert public.claim_join_approval_notification((select id from public.organisation_join_requests where profile_id = u_b), u_b) is null,
    'the requester cannot claim it';
  assert public.claim_join_approval_notification((select id from public.organisation_join_requests where profile_id = u_b), u_out) is null,
    'an outsider cannot claim it';
  v_claim := public.claim_join_approval_notification((select id from public.organisation_join_requests where profile_id = u_b), u_admin);
  assert v_claim ->> 'requester_email' = 'b@acme-gl32.example' and v_claim ->> 'new_workspace_name' = 'Corporate PMO'
     and v_claim -> 'workspace_names' = '["Corporate PMO"]'::jsonb and v_claim ->> 'role' = 'viewer'
     and v_claim ->> 'organisation_name' = 'Acme GL32' and (v_claim ->> 'email_bounced')::boolean = false,
     'admin claims the approval email: ' || v_claim::text;
  assert public.claim_join_approval_notification((select id from public.organisation_join_requests where profile_id = u_b), u_admin) is null,
    'claimed only once';
  v_claim := public.claim_join_approval_notification((select id from public.organisation_join_requests where profile_id = u_d), u_admin);
  assert v_claim -> 'workspace_names' = '["DTS", "Estates PMO"]'::jsonb and v_claim ->> 'new_workspace_name' = 'Estates PMO',
    'lists every workspace: ' || v_claim::text;
  insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), 'e@acme-gl32.example', now());
  assert pg_temp.hint_of((select id from auth.users where email = 'e@acme-gl32.example'),
    format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, v_ws)) = 'ok', 'E asks';
  assert public.claim_join_approval_notification((select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id
                                                  where u.email = 'e@acme-gl32.example'), u_admin) is null, 'a pending request cannot be claimed';
  update public.organisation_join_requests set status = 'approved', decided_at = now() - interval '2 days'
   where profile_id = (select id from auth.users where email = 'e@acme-gl32.example');
  assert public.claim_join_approval_notification((select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id
                                                  where u.email = 'e@acme-gl32.example'), u_admin) is null, 'an old approval cannot be claimed';
  perform pg_temp.as_user(u_admin);
  begin
    perform public.claim_join_approval_notification((select id from public.organisation_join_requests where profile_id = u_d), u_admin);
    raise exception 'claim callable by authenticated';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';
  checks := checks + 9;

  -- 8c. Team admins (section 8). B is the admin of Corporate PMO.
  v_new := (select id from public.workspaces where organisation_id = v_org and name = 'Corporate PMO');
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t1@acme-gl32.example","role":"viewer"}]', array[%L::uuid])$q$, v_org, v_new))
    = '42501', 'team admins cannot invite while the setting is off';
  assert pg_temp.hint_of(u_b, format($q$select public.set_team_admins_add_people(%L, true)$q$, v_org)) = '42501', 'only org admins switch it on';
  assert pg_temp.hint_of(u_admin, format($q$select public.set_team_admins_add_people(%L, true)$q$, v_org)) = 'ok', 'admin switches it on';
  perform pg_temp.as_user(u_b);
  assert public.my_team_admin_workspaces(v_org) = array[v_new], 'B can add people to Corporate PMO only';
  execute 'reset role';
  perform pg_temp.as_user(u_a);
  assert public.my_team_admin_workspaces(v_org) = '{}', 'A (DTS viewer) cannot';
  execute 'reset role';
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t1@acme-gl32.example","role":"contributor"}]', array[%L::uuid])$q$, v_org, v_new))
    = 'ok', 'B invites a contributor to Corporate PMO';
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t2@acme-gl32.example","role":"viewer"}]', array[%L::uuid])$q$, v_org, v_ws))
    = 'team_admin_workspace', 'not to DTS';
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t2@acme-gl32.example","role":"viewer"}]', array[%L::uuid, %L::uuid])$q$, v_org, v_new, v_ws))
    = 'team_admin_workspace', 'not to DTS alongside their own';
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t2@acme-gl32.example","role":"pmo"}]', array[%L::uuid])$q$, v_org, v_new))
    = 'team_admin_role', 'not as PMO';
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t2@acme-gl32.example","role":"viewer"}]', '{}')$q$, v_org))
    = 'team_admin_workspace', 'not without a workspace';
  perform pg_temp.as_user(u_b);
  assert (select count(*) from public.organisation_invites where organisation_id = v_org) = 1, 'B sees only the invitation B sent';
  assert (select count(*) from public.organisation_invite_workspaces where organisation_id = v_org) = 1, 'and its workspace';
  execute 'reset role';
  assert pg_temp.hint_of(u_b, format($q$select public.resend_invite(%L)$q$,
    (select id from public.organisation_invites where email = 't1@acme-gl32.example'))) = 'ok', 'B resends own invitation';
  perform pg_temp.as_user(u_admin);
  perform public.create_invites(v_org, '[{"email":"t3@acme-gl32.example","role":"viewer"}]', array[v_new]);
  execute 'reset role';
  assert pg_temp.hint_of(u_b, format($q$select public.revoke_invite(%L)$q$,
    (select id from public.organisation_invites where email = 't3@acme-gl32.example'))) = '42501', 'B cannot revoke the admin''s invitation';
  assert pg_temp.hint_of(u_b, format($q$select public.revoke_invite(%L)$q$,
    (select id from public.organisation_invites where email = 't1@acme-gl32.example'))) = 'ok', 'B revokes own invitation';
  checks := checks + 15;

  -- Requests naming B's workspace: B sees, approves (own workspace, up to manager) or declines them.
  insert into auth.users (id, email, email_confirmed_at) values
    (gen_random_uuid(), 'f@acme-gl32.example', now()), (gen_random_uuid(), 'g@acme-gl32.example', now());
  assert pg_temp.hint_of((select id from auth.users where email = 'f@acme-gl32.example'),
    format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, v_new)) = 'ok', 'F asks for Corporate PMO';
  assert pg_temp.hint_of((select id from auth.users where email = 'g@acme-gl32.example'),
    format($q$select public.request_to_join_team(%L, null, %L)$q$, v_org, v_ws)) = 'ok', 'G asks for DTS';
  perform pg_temp.as_user(u_b);
  assert (select count(*) from public.organisation_join_requests where status = 'pending' and organisation_id = v_org) = 1,
    'B sees only the request for Corporate PMO';
  execute 'reset role';
  v_claim := public.claim_join_request_notification(
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'f@acme-gl32.example'),
    (select id from auth.users where email = 'f@acme-gl32.example'));
  assert v_claim -> 'admin_emails' ? 'b@acme-gl32.example' and v_claim -> 'admin_emails' ? 'admin@acme-gl32.example',
    'B and the org admin are emailed: ' || (v_claim -> 'admin_emails')::text;
  v_claim := public.claim_join_request_notification(
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'g@acme-gl32.example'),
    (select id from auth.users where email = 'g@acme-gl32.example'));
  assert not (v_claim -> 'admin_emails' ? 'b@acme-gl32.example'), 'B is not emailed about DTS';
  assert pg_temp.hint_of(u_b, format($q$select public.decide_join_request(%L, true, 'viewer', array[%L::uuid])$q$,
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'g@acme-gl32.example'), v_ws))
    = '42501', 'B cannot decide a DTS request';
  assert pg_temp.hint_of(u_b, format($q$select public.decide_join_request(%L, true, 'admin', array[%L::uuid])$q$,
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'f@acme-gl32.example'), v_new))
    = 'team_admin_role', 'B cannot approve as admin';
  assert pg_temp.hint_of(u_b, format($q$select public.decide_join_request(%L, true, 'viewer', array[%L::uuid])$q$,
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'f@acme-gl32.example'), v_ws))
    = 'team_admin_workspace', 'B cannot approve into DTS';
  assert pg_temp.hint_of(u_b, format($q$select public.decide_join_request(%L, true, 'contributor', array[%L::uuid])$q$,
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'f@acme-gl32.example'), v_new))
    = 'ok', 'B approves F into Corporate PMO';
  assert (select role from public.workspace_members where workspace_id = v_new
          and profile_id = (select id from auth.users where email = 'f@acme-gl32.example')) = 'contributor', 'F is in Corporate PMO';
  assert public.claim_join_approval_notification(
    (select r.id from public.organisation_join_requests r join auth.users u on u.id = r.profile_id where u.email = 'f@acme-gl32.example'), u_b)
    ->> 'approved_by' is not distinct from (select display_name from public.profiles where id = u_b), 'B can send the approval email';
  checks := checks + 10;

  -- Switched off again: B can't invite or decide any more.
  assert pg_temp.hint_of(u_admin, format($q$select public.set_team_admins_add_people(%L, false)$q$, v_org)) = 'ok', 'switched off';
  assert pg_temp.hint_of(u_b, format($q$select public.create_invites(%L, '[{"email":"t4@acme-gl32.example","role":"viewer"}]', array[%L::uuid])$q$, v_org, v_new))
    = '42501', 'no invitations once off';
  checks := checks + 2;

  -- 9. Deleting a requested (empty) workspace leaves the request, without the workspace.
  perform set_config('request.jwt.claims', '', true);
  insert into public.workspaces (organisation_id, name) values (v_org, 'Short-lived') returning id into v_new;
  update public.organisation_join_requests set status = 'withdrawn' where profile_id = u_a;
  update public.organisation_join_requests set workspace_id = v_new where profile_id = u_a;
  delete from public.workspaces where id = v_new;
  assert (select workspace_id from public.organisation_join_requests where profile_id = u_a) is null
     and (select organisation_id from public.organisation_join_requests where profile_id = u_a) = v_org,
     'workspace deletion clears only the workspace link';
  checks := checks + 1;

  raise notice 'join_team_choice: % checks passed', checks;
end $$;

rollback;
