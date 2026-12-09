-- Complimentary plan (migration 20261209103216_complimentary_plan): organisations created by people
-- from a sponsor (confirmed email domain, or Microsoft tenant) are complimentary: writable, no trial
-- end, no seat cap, no billing notices. Everyone else still gets the trial. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/complimentary_plan.sql
begin;

create or replace function pg_temp.as_user(p_user uuid, p_guest boolean default false) returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'is_anonymous', p_guest,
    'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::int))
  )::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.new_org_plan(p_user uuid, p_name text) returns text
language plpgsql as $$
declare v_org uuid; v_plan text;
begin
  perform pg_temp.as_user(p_user);
  v_org := public.create_organisation(p_name => p_name, p_sector => 'general');
  execute 'reset role';
  select s.plan into v_plan from public.organisation_subscriptions s where s.organisation_id = v_org;
  return v_plan;
end $$;

do $$
declare
  u_dundee uuid := gen_random_uuid();
  u_sub uuid := gen_random_uuid();
  u_unconfirmed uuid := gen_random_uuid();
  u_lookalike uuid := gen_random_uuid();
  u_gmail uuid := gen_random_uuid();
  u_tenant uuid := gen_random_uuid();
  v_org uuid;
  v_sub public.organisation_subscriptions;
  checks int := 0;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (u_dundee, 'pm@dundee.ac.uk', now()),
    (u_sub, 'someone@staff.dundee.ac.uk', now()),
    (u_unconfirmed, 'new@dundee.ac.uk', null),
    (u_lookalike, 'x@notdundee.ac.uk', now()),
    (u_gmail, 'x@gmail.com', now()),
    (u_tenant, 'x@contractor.example', now());
  insert into auth.identities (user_id, provider, provider_id, identity_data) values
    (u_tenant, 'azure', 'oid-1',
     jsonb_build_object('custom_claims', jsonb_build_object('tid', 'AE323139-093A-4D2A-81A6-5D334BCD9019')));

  assert pg_temp.new_org_plan(u_dundee, 'Dundee team') = 'complimentary', 'dundee.ac.uk is complimentary';
  assert pg_temp.new_org_plan(u_sub, 'Dundee sub') = 'complimentary', 'subdomain is complimentary';
  assert pg_temp.new_org_plan(u_tenant, 'Dundee tenant') = 'complimentary', 'University tenant is complimentary';
  assert pg_temp.new_org_plan(u_unconfirmed, 'Unconfirmed') = 'trial', 'unconfirmed email gets the trial';
  assert pg_temp.new_org_plan(u_lookalike, 'Lookalike') = 'trial', 'look-alike domain gets the trial';
  assert pg_temp.new_org_plan(u_gmail, 'Gmail') = 'trial', 'other domains get the trial';
  checks := checks + 6;

  -- Complimentary: no trial end, writable, no seat cap.
  select o.id into v_org from public.organisations o where o.name = 'Dundee team';
  select * into v_sub from public.organisation_subscriptions s where s.organisation_id = v_org;
  assert v_sub.trial_ends_at is null, 'no trial end';
  assert private.organisation_is_writable(v_org), 'writable';
  assert private.seat_limit(v_org) = 1000000, 'no seat cap';
  -- Still writable long after a trial would have ended.
  update public.organisation_subscriptions set created_at = now() - interval '2 years' where organisation_id = v_org;
  assert private.organisation_is_writable(v_org), 'still writable';
  checks := checks + 4;

  -- A trial organisation is unchanged: 14 days, trial allowance.
  select o.id into v_org from public.organisations o where o.name = 'Gmail';
  select * into v_sub from public.organisation_subscriptions s where s.organisation_id = v_org;
  assert v_sub.trial_ends_at > now() + interval '13 days', 'trial has its end';
  assert private.seat_limit(v_org) = v_sub.trial_seat_allowance, 'trial allowance';
  checks := checks + 2;

  -- No billing notices for complimentary organisations, even with a stray trial date.
  update public.organisation_subscriptions s set trial_ends_at = now() + interval '1 day'
   where s.organisation_id in (select id from public.organisations where name = 'Dundee team');
  perform private.queue_billing_notices();
  assert not exists (select 1 from public.billing_notices b join public.organisations o on o.id = b.organisation_id
                     where o.name = 'Dundee team'), 'no billing notices';
  checks := checks + 1;

  -- Nobody signed in can read or change the sponsor list.
  perform pg_temp.as_user(u_dundee);
  begin
    perform 1 from private.complimentary_sponsors;
    raise exception 'sponsors readable';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.caller_is_complimentary();
  exception when insufficient_privilege then null;  -- either is fine: it only answers for the caller
  end;
  execute 'reset role';
  checks := checks + 1;

  raise notice 'complimentary_plan: % checks passed', checks;
end $$;

rollback;
