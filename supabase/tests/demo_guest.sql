-- Open demo (migration 20261209092555_demo_guest_access): an anonymous guest joins the demo as a
-- read-only viewer and can do nothing else; guests see only themselves among people; old guests are
-- pruned without touching anyone else. Needs supabase/seed/reports_demo.sql. Rolled back.
--   psql -v ON_ERROR_STOP=1 -At -d vpmo -f supabase/tests/demo_guest.sql
begin;

create or replace function pg_temp.as_user(p_user uuid, p_guest boolean) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object(
    'sub', p_user, 'role', 'authenticated', 'session_id', gen_random_uuid(), 'aal', 'aal1',
    'is_anonymous', p_guest,
    'amr', json_build_array(json_build_object('method', case when p_guest then 'anonymous' else 'password' end,
                                              'timestamp', extract(epoch from now())::int))
  )::text, true);
  execute 'set local role authenticated';
end $$;

-- Refused with hint guest_account?
create or replace function pg_temp.guest_refused(p_sql text) returns boolean language plpgsql as $$
declare v_hint text;
begin
  execute p_sql;
  return false;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  return v_hint = 'guest_account';
end $$;
grant execute on function pg_temp.guest_refused(text) to authenticated;

do $$
declare
  demo constant uuid := 'd0000000-0000-4000-8000-000000000100';
  partner constant uuid := 'd0000000-0000-4000-8000-000000000200';
  u_pmo constant uuid := 'd0000000-0000-4000-8000-000000000001';
  guest uuid := gen_random_uuid();
  old_member uuid := gen_random_uuid();
  v_org uuid;
  v_ws uuid;
  v_project uuid;
  v_err text;
  n int;
  checks int := 0;
begin
  -- Only the seeded trust is the demo here.
  update public.organisations set is_demo = false where id <> demo and is_demo;
  select id, workspace_id into v_project, v_ws from public.projects where organisation_id = demo limit 1;

  insert into auth.users (id, is_anonymous) values (guest, true);
  assert (select display_name from public.profiles where id = guest) = 'Demo guest', 'guest profile name';

  -- Joins the demo as a viewer, with no resource of their own.
  perform pg_temp.as_user(guest, true);
  v_org := public.join_demo_as_viewer();
  assert v_org = demo, 'guest joined the demo';
  assert (select count(*) from public.projects where organisation_id = demo) > 0, 'guest reads demo projects';
  checks := checks + 3;

  execute 'reset role';
  assert (select role from public.organisation_members where organisation_id = demo and profile_id = guest) = 'viewer',
    'guest is a viewer';
  assert not exists (select 1 from public.resources where profile_id = guest), 'no resource for the guest';
  checks := checks + 2;

  -- Sees only themselves among people.
  perform pg_temp.as_user(guest, true);
  select count(*) into n from public.profiles;
  assert n = 1, format('guest sees %s profiles', n);
  select count(*) into n from public.organisation_members;
  assert n = 1, format('guest sees %s memberships', n);
  -- Including through the definer functions Settings › Members and the tier history use.
  select count(*) into n from public.list_organisation_members(demo);
  assert n = 1, format('guest lists %s members', n);
  assert not exists (select 1 from public.project_tier_history(v_project) h where h.changed_by is not null),
    'guest sees who changed a tier';
  checks := checks + 4;

  -- Can't create, join, accept terms or write.
  assert pg_temp.guest_refused($q$select public.create_organisation(p_name => 'Guest org', p_sector => 'general')$q$),
    'guest create_organisation refused';
  assert pg_temp.guest_refused(format($q$select public.accept_terms(%L, '2026-11-10', 'sign_in_prompt')$q$, demo)),
    'guest accept_terms refused';
  begin
    perform public.request_to_join(partner, null);
    v_err := null;
  exception when others then
    v_err := sqlstate;
  end;
  assert v_err is not null, 'guest request_to_join refused';
  begin
    insert into public.risks (organisation_id, workspace_id, project_id, title) values (demo, v_ws, v_project, 'guest');
    v_err := null;
  exception when others then
    v_err := sqlstate;
  end;
  assert v_err is not null, 'guest can''t write';
  checks := checks + 4;

  -- Even a definer path can't make a guest more than a demo viewer, or a member elsewhere.
  execute 'reset role';
  assert pg_temp.guest_refused(format($q$update public.organisation_members set role = 'admin'
    where organisation_id = %L and profile_id = %L$q$, demo, guest)), 'guest can''t be promoted';
  assert pg_temp.guest_refused(format($q$insert into public.organisation_members (organisation_id, profile_id, role)
    values (%L, %L, 'viewer')$q$, partner, guest)), 'guest can''t join another organisation';
  checks := checks + 2;

  -- A real member still sees colleagues.
  perform pg_temp.as_user(u_pmo, false);
  select count(*) into n from public.profiles;
  assert n > 1, 'member sees colleagues';
  select count(*) into n from public.organisation_members where organisation_id = demo;
  assert n > 1, 'member sees the member list';
  select count(*) into n from public.list_organisation_members(demo);
  assert n > 1, 'member lists the members';
  checks := checks + 3;

  -- Prune: old guests go, recent guests and real accounts stay.
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  insert into auth.users (id, is_anonymous, created_at, last_sign_in_at)
  values (old_member, false, now() - interval '60 days', now() - interval '60 days');
  assert private.prune_demo_guests() = 0, 'recent guest kept';
  update auth.users set created_at = now() - interval '8 days', last_sign_in_at = now() - interval '8 days'
   where id = guest;
  assert private.prune_demo_guests() = 1, 'old guest pruned';
  assert not exists (select 1 from auth.users where id = guest), 'guest auth user gone';
  assert not exists (select 1 from public.organisation_members where profile_id = guest), 'guest membership gone';
  -- Closed (production, where profiles_id_fkey is gone) or removed with the auth user (local).
  assert not exists (select 1 from public.profiles where id = guest and closed_at is null), 'guest profile closed';
  assert exists (select 1 from auth.users where id = old_member), 'real account untouched';
  assert exists (select 1 from public.organisation_members where profile_id = u_pmo), 'members untouched';
  checks := checks + 7;

  raise notice 'demo_guest: % checks passed', checks;
end $$;

rollback;
