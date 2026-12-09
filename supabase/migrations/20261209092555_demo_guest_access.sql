-- Open demo: view the demo as an anonymous guest (09/12/2026). Approved by Chris 09/12/2026 (D1 7 days,
-- D2 hide people and swap real addresses, D3 guests skip the Terms). Proposal: docs/sql/demo-guest-access.sql.
-- 1. Who is a guest ------------------------------------------------------------------------------
create or replace function private.is_guest_session()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;
revoke execute on function private.is_guest_session() from public, anon;
grant execute on function private.is_guest_session() to authenticated;

-- 2. Guests only ever join the demo, as viewers --------------------------------------------------
-- A BEFORE trigger, so it covers join_demo_as_viewer, accept_invite, join-request approval and any
-- future path. auth.jwt() is the caller's even inside SECURITY DEFINER functions.
create or replace function private.guest_membership_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_guest_session()
     and not (new.role = 'viewer'
              and exists (select 1 from public.organisations o where o.id = new.organisation_id and o.is_demo)) then
    raise exception 'Create an account first.' using errcode = '42501', hint = 'guest_account';
  end if;
  return new;
end $$;
revoke execute on function private.guest_membership_guard() from public, anon;
create trigger organisation_members_01_guest before insert or update on public.organisation_members
  for each row execute function private.guest_membership_guard();

-- 3. Guests can't create organisations, ask to join, or accept the Terms ---------------------------
create or replace function private.guest_refused()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_guest_session() then
    raise exception 'Create an account first.' using errcode = '42501', hint = 'guest_account';
  end if;
  return new;
end $$;
revoke execute on function private.guest_refused() from public, anon;
create trigger organisations_01_guest before insert on public.organisations
  for each row execute function private.guest_refused();
create trigger organisation_join_requests_01_guest before insert on public.organisation_join_requests
  for each row execute function private.guest_refused();
create trigger terms_acceptances_01_guest before insert on public.terms_acceptances
  for each row execute function private.guest_refused();

-- Guests get no resource in the demo (one change: the first `if`), and a readable profile name.
create or replace function private.link_profile_to_resource()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  p public.profiles;
begin
  if exists (select 1 from auth.users u where u.id = new.profile_id and u.is_anonymous) then
    return new;
  end if;
  select * into p from public.profiles where id = new.profile_id;
  if exists (select 1 from public.resources r where r.organisation_id = new.organisation_id and r.profile_id = new.profile_id) then
    return new;
  end if;
  update public.resources r set profile_id = new.profile_id
  where r.id = (
    select r2.id from public.resources r2
    where r2.organisation_id = new.organisation_id and r2.profile_id is null
      and p.email <> '' and lower(r2.email) = lower(p.email)
    order by r2.is_bookable desc, r2.created_at
    limit 1
  );
  if not found then
    insert into public.resources (organisation_id, profile_id, name, email, is_bookable)
    values (new.organisation_id, new.profile_id, p.display_name, nullif(p.email, ''), false);
  end if;
  return new;
end;
$function$;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    case when new.is_anonymous then 'Demo guest' else
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'New user'
    ) end,
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

-- 4. Guests see only themselves among people (D2) ---------------------------------------------------
alter policy profiles_select on public.profiles using (
  id = (select auth.uid())
  or (not (select private.is_guest_session()) and id = any ((select private.my_colleague_ids())::uuid[]))
);
alter policy organisation_members_select on public.organisation_members using (
  organisation_id = any ((select private.my_org_ids())::uuid[])
  and (not (select private.is_guest_session()) or profile_id = (select auth.uid()))
);

-- 5. Nightly removal of old guests (D1) ------------------------------------------------------------
-- Same shape as account closure: memberships and personal rows go, the profile becomes a tombstone
-- (audit rows still point at it), then the auth user is deleted. Only anonymous users are touched.
create or replace function private.prune_demo_guests(p_idle interval default interval '7 days', p_limit int default 500)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  select coalesce(array_agg(u.id), '{}') into v_ids
  from (select u.id from auth.users u
        where u.is_anonymous and coalesce(u.last_sign_in_at, u.created_at) < now() - p_idle
        order by u.created_at limit p_limit) u;
  if cardinality(v_ids) = 0 then return 0; end if;
  delete from public.workspace_members w where w.profile_id = any (v_ids);
  delete from public.organisation_members m where m.profile_id = any (v_ids);
  delete from public.dashboards d where d.owner_id = any (v_ids);
  delete from public.saved_views v where v.owner_id = any (v_ids);
  delete from public.user_favourites f where f.profile_id = any (v_ids);
  delete from public.notifications n where n.recipient_id = any (v_ids);
  update public.profiles p set closed_at = now(), last_organisation_id = null, preferences = '{}'::jsonb
   where p.id = any (v_ids);
  delete from auth.users u where u.id = any (v_ids) and u.is_anonymous;
  return cardinality(v_ids);
end $$;
revoke execute on function private.prune_demo_guests(interval, int) from public, anon, authenticated;
select cron.schedule('vpmo-prune-demo-guests', '10 4 * * *', $$select private.prune_demo_guests()$$);

-- 6. Demo data: no real addresses (D2) --------------------------------------------------------------
-- Data change in the demo organisation only. Contact emails on resources, not sign-in addresses.
update public.resources r
   set email = split_part(lower(r.email), '@', 1) || '@example.com'
  from public.organisations o
 where o.id = r.organisation_id and o.is_demo
   and split_part(lower(r.email), '@', 2) in ('dundee.ac.uk', 'gmail.com');

