-- GL-33 Shared email domains and Microsoft tenants: run this whole file once in the Supabase SQL
-- editor. One transaction: it all applies or nothing does. Same SQL as migration
-- 20261226190000_gl_33_shared_domains. On 26/12/2026 no organisation on production had a shared
-- domain or tenant, so nobody's access changes.
begin;

-- GL-33: email domains and Microsoft tenants shared by many organisations.
-- Part 1 of docs/nhs-signup-plan.md. Additive: one private table with 8 rows, two new functions, and
-- two functions replaced with the same signature (add_join_domain, find_joinable_organisations).
-- No drop, delete or truncate; no existing row changes.
--
-- The problem: everyone in the English NHS can have an @nhs.net address, in one Microsoft tenant.
-- An organisation that added either to "Let colleagues ask to join" would be offered, with its
-- workspace names, to every NHS user. (Joining still needed an admin's approval.)
--
-- Now:
--   * a shared email domain can't be added (hint shared_domain);
--   * a shared Microsoft tenant can be added, because "Require Microsoft sign-in" (GL-23) needs one,
--     but it never lets anyone find or ask to join the organisation;
--   * either kind already stored is ignored when finding organisations to join.
-- Matching is exact, so a trust's own domain (leedsth.nhs.uk) works as before.

-- 1. The list. SQL editor only, like private.complimentary_sponsors.
create table private.shared_identity_domains (
  kind text not null check (kind in ('email_domain', 'entra_tenant')),
  value text not null check (value = lower(value) and value <> ''),
  note text,
  created_at timestamptz not null default now(),
  primary key (kind, value)
);
alter table private.shared_identity_domains enable row level security;
revoke all on private.shared_identity_domains from public, anon, authenticated;
comment on table private.shared_identity_domains is
  'GL-33: email domains and Entra tenants many organisations share. They never identify one organisation.';

-- Tenant ids read on 26/12/2026 from Microsoft's published configuration for each domain:
-- https://login.microsoftonline.com/<domain>/v2.0/.well-known/openid-configuration
insert into private.shared_identity_domains (kind, value, note) values
  ('email_domain', 'nhs.net', 'NHS England shared mail (NHS.net Connect)'),
  ('email_domain', 'nhs.scot', 'NHS Scotland shared mail'),
  ('email_domain', 'wales.nhs.uk', 'NHS Wales shared mail'),
  ('email_domain', 'hscni.net', 'Health and Social Care Northern Ireland shared mail'),
  ('entra_tenant', '37c354b2-85b0-47f5-b222-07b48d774ee3', 'nhs.net'),
  ('entra_tenant', '10efe0bd-a030-4bca-809c-b5e6745e499a', 'nhs.scot'),
  ('entra_tenant', 'bb5628b8-e328-4082-a856-433c9edc8fae', 'wales.nhs.uk'),
  ('entra_tenant', '8d733bf0-442e-4449-b747-a765ea359ff8', 'hscni.net');

create function private.is_shared_identity(p_kind text, p_value text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.shared_identity_domains s where s.kind = p_kind and s.value = lower(p_value)
  );
$$;
revoke execute on function private.is_shared_identity(text, text) from public, anon, authenticated;

-- 2. Which of an organisation's entries are shared, for Settings (admins only, like the entries).
create function public.shared_join_domain_ids(p_organisation_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id from public.organisation_join_domains d
  where d.organisation_id = p_organisation_id
    and p_organisation_id = any (private.my_org_ids('admin'))
    and private.is_shared_identity(d.kind, d.value);
$$;
revoke execute on function public.shared_join_domain_ids(uuid) from public, anon;
grant execute on function public.shared_join_domain_ids(uuid) to authenticated;

-- 3. Adding a domain: 2.1's function with one more check.
create or replace function public.add_join_domain(p_organisation_id uuid, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_confirmed boolean;
  v_value text;
  v_via text;
  v_id uuid;
begin
  perform private.assert_org_admin(p_organisation_id);
  if exists (select 1 from public.organisations o where o.id = p_organisation_id and o.is_demo) then
    raise exception 'The demo organisation can''t take join requests' using errcode = '42501';
  end if;
  if p_kind = 'email_domain' then
    select e.email, e.confirmed into v_email, v_confirmed from private.auth_email() e;
    if not coalesce(v_confirmed, false) then
      raise exception 'Confirm your email address first' using errcode = 'P0001', hint = 'email_unconfirmed';
    end if;
    v_value := private.email_domain(v_email);
    if v_value is null or private.is_personal_email_domain(v_value) then
      raise exception 'Personal email domains such as % can''t be used', coalesce(v_value, 'this')
        using errcode = 'P0001', hint = 'personal_domain';
    end if;
    if private.is_shared_identity('email_domain', v_value) then  -- GL-33
      raise exception '@% addresses are shared by many organisations, so they can''t show who works for yours. Invite people by email instead.', v_value
        using errcode = 'P0001', hint = 'shared_domain';
    end if;
    v_via := 'admin_email';
  elsif p_kind = 'entra_tenant' then
    v_value := private.auth_entra_tenant();
    if v_value is null then
      raise exception 'Sign in with Microsoft from your organisation''s account first'
        using errcode = 'P0001', hint = 'no_entra_tenant';
    end if;
    if private.is_consumer_entra_tenant(v_value) then
      raise exception 'Personal Microsoft accounts can''t be used' using errcode = 'P0001', hint = 'personal_domain';
    end if;
    v_via := 'admin_microsoft_sign_in';
  else
    raise exception 'Unknown kind %', p_kind using errcode = '22023';
  end if;

  insert into public.organisation_join_domains (organisation_id, kind, value, verified_by, verified_via)
  values (p_organisation_id, p_kind, v_value, (select auth.uid()), v_via)
  on conflict (organisation_id, kind, value) do nothing
  returning id into v_id;
  if v_id is null then
    select d.id into v_id from public.organisation_join_domains d
    where d.organisation_id = p_organisation_id and d.kind = p_kind and d.value = v_value;
  else
    perform private.write_audit(p_organisation_id, 'join_domain.added', 'organisation_join_domains', v_id,
                                jsonb_build_object('kind', p_kind, 'value', v_value));
  end if;
  return v_id;
end;
$$;

-- 4. Finding organisations to join: 2.1's function with one more condition. joinable_workspaces and
-- request_to_join_team (GL-32) both go through it.
create or replace function public.find_joinable_organisations()
returns table (organisation_id uuid, organisation_name text, matched_by text, request_status text,
               requested_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select e.email, e.confirmed, private.email_domain(e.email) as domain, private.auth_entra_tenant() as tid
    from private.auth_email() e
  )
  select distinct on (o.id) o.id, o.name, d.kind, r.status, r.created_at
  from me
  join public.organisation_join_domains d
    on (d.kind = 'email_domain' and me.confirmed and d.value = me.domain
        and not private.is_personal_email_domain(me.domain))
    or (d.kind = 'entra_tenant' and me.tid is not null and d.value = me.tid
        and not private.is_consumer_entra_tenant(me.tid))
  join public.organisation_join_settings js on js.organisation_id = d.organisation_id and js.requests_enabled
  join public.organisations o on o.id = d.organisation_id and not o.is_demo
  left join lateral (
    select r.status, r.created_at from public.organisation_join_requests r
    where r.organisation_id = o.id and r.profile_id = (select auth.uid())
    order by r.created_at desc limit 1
  ) r on true
  where not private.is_shared_identity(d.kind, d.value)  -- GL-33: shared by many organisations
    and not exists (
    select 1 from public.organisation_members m
    where m.organisation_id = o.id and m.profile_id = (select auth.uid())
  )
  order by o.id, (d.kind = 'entra_tenant') desc;
$$;

-- Record it in the migration history, as the repo's file.
insert into supabase_migrations.schema_migrations (version, name)
values ('20261226190000', 'gl_33_shared_domains')
on conflict (version) do nothing;

commit;

-- After it commits, run this check.
select 'shared entries' as check, count(*)::text as result from private.shared_identity_domains
union all select 'anon can run the new function', has_function_privilege('anon', 'public.shared_join_domain_ids(uuid)', 'execute')::text
union all select 'organisations with a shared entry', count(distinct d.organisation_id)::text
 from public.organisation_join_domains d where private.is_shared_identity(d.kind, d.value)
union all select 'history row', count(*)::text from supabase_migrations.schema_migrations where version = '20261226190000';
-- Expected: shared entries 8, anon false, organisations with a shared entry 0, history row 1.
