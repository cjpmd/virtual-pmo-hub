-- GL-30 People without an ORMO login: run this whole file once in the Supabase SQL editor.
-- One transaction: it all applies or nothing does. Additive only (no drop, delete or truncate).
-- The same SQL as supabase/migrations/20261210100000_gl_30_people_without_login.sql; the last statement records it in the history.
begin;

-- GL-30: people without an ORMO login (named resources).
-- Proposal and decisions: docs/sql/gl-30-people-without-login.sql. Additive only: no drop, delete or
-- truncate statement in the migration itself (remove_person deletes one unreferenced record on request).
--
-- resources.profile_id has always been optional, so a person without a login is a resources row with
-- profile_id null and is_placeholder false. What this adds:
--   * Managers (organisation role manager and above) can add and edit people without a login, as they
--     can placeholders today. PMO / admins keep their existing rights. Nobody links a login by update:
--     the manager policies require profile_id to stay null.
--   * One login-less person per email address in an organisation (resources_10_unlinked_email).
--   * Joining matches a login-less person by email but never a placeholder (link_profile_to_resource).
--   * link_person_to_member: PMO / admin links a login-less person to a member who joined with another
--     address; the member's own auto-created record is removed when nothing refers to it.
--   * remove_person: removes a login-less person; when records still name them, the name and email are
--     cleared ("Removed person") instead, so the records keep a placeholder name and nothing personal.

-- 1. Managers may add and edit people without a login --------------------------------------------
create policy resources_insert_unlinked on public.resources for insert to authenticated
  with check (
    profile_id is null and not is_placeholder
    and organisation_id = any ((select private.my_org_ids('manager'))::uuid[])
  );
create policy resources_update_unlinked on public.resources for update to authenticated
  using (
    profile_id is null and not is_placeholder
    and organisation_id = any ((select private.my_org_ids('manager'))::uuid[])
  )
  with check (
    profile_id is null and not is_placeholder
    and organisation_id = any ((select private.my_org_ids('manager'))::uuid[])
  );

-- 2. One login-less person per email address -----------------------------------------------------
create function private.resources_unlinked_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null then
    new.email := lower(btrim(new.email));
    if new.email = '' then
      new.email := null;
    end if;
  end if;
  if new.email is not null and new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address, or leave it blank.'
      using errcode = '22023', hint = 'resource_email_invalid';
  end if;
  -- Only login-less people are checked: a member's record carries their sign-in address.
  if new.profile_id is null and not new.is_placeholder and new.email is not null
     and (tg_op = 'INSERT' or new.email is distinct from old.email or old.profile_id is not null)
     and exists (
       select 1 from public.resources r
       where r.organisation_id = new.organisation_id and r.id <> new.id
         and lower(r.email) = new.email and not r.is_placeholder
     ) then
    raise exception 'Someone in this organisation already uses %.', new.email
      using errcode = '22023', hint = 'resource_email_taken';
  end if;
  return new;
end;
$$;
revoke execute on function private.resources_unlinked_email() from public, anon;

create trigger resources_10_unlinked_email before insert or update of email, profile_id on public.resources
  for each row execute function private.resources_unlinked_email();

-- 3. Joining never claims a placeholder ---------------------------------------------------------
-- Same as before (demo_guest_access), plus "and not r2.is_placeholder"; active records first.
create or replace function private.link_profile_to_resource()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
      and not r2.is_placeholder  -- GL-30
      and p.email <> '' and lower(r2.email) = lower(p.email)
    order by r2.is_active desc, r2.is_bookable desc, r2.created_at
    limit 1
  );
  if not found then
    insert into public.resources (organisation_id, profile_id, name, email, is_bookable)
    values (new.organisation_id, new.profile_id, p.display_name, nullif(p.email, ''), false);
  end if;
  return new;
end;
$$;

-- 4. How many records name a person ---------------------------------------------------------------
-- Every foreign key to resources except the cascading ones (skills, leave, forum seats belong to the
-- person and go with them). Built from the catalog so new references are counted automatically.
create function private.resource_reference_count(p_resource uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  fk record;
  n bigint;
  total bigint := 0;
begin
  for fk in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c
    cross join lateral unnest(c.conkey, c.confkey) as k(col_num, ref_num)
    join pg_attribute ra on ra.attrelid = c.confrelid and ra.attnum = k.ref_num and ra.attname = 'id'
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.col_num
    where c.contype = 'f' and c.confrelid = 'public.resources'::regclass and c.confdeltype <> 'c'
  loop
    execute format('select count(*) from %s where %I = $1', fk.tbl, fk.col) into n using p_resource;
    total := total + n;
  end loop;
  return total;
end;
$$;
revoke execute on function private.resource_reference_count(uuid) from public, anon, authenticated;

-- 5. Link a login-less person to a member ---------------------------------------------------------
create function public.link_person_to_member(p_resource uuid, p_profile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.resources;
  own public.resources;
begin
  select * into r from public.resources where id = p_resource for update;
  if r.id is null or not private.has_org_role(r.organisation_id, 'pmo') then
    raise exception 'Only PMO and admins can link people to members.' using errcode = '42501';
  end if;
  if r.profile_id is not null or r.is_placeholder then
    raise exception 'This person already has an ORMO login.' using errcode = '22023', hint = 'resource_linked';
  end if;
  if not exists (select 1 from public.organisation_members m where m.organisation_id = r.organisation_id and m.profile_id = p_profile)
     or exists (select 1 from auth.users u where u.id = p_profile and u.is_anonymous) then
    raise exception 'That person isn''t a member of this organisation.' using errcode = '22023', hint = 'not_a_member';
  end if;
  select * into own from public.resources where organisation_id = r.organisation_id and profile_id = p_profile for update;
  if own.id is not null then
    if private.resource_reference_count(own.id) > 0 then
      raise exception '% is already named on tasks, bookings or records under their own entry, so the two can''t be joined automatically.', own.name
        using errcode = '22023', hint = 'member_resource_in_use';
    end if;
    delete from public.resources where id = own.id;
  end if;
  update public.resources
  set profile_id = p_profile,
      email = coalesce((select nullif(p.email, '') from public.profiles p where p.id = p_profile), email),
      is_active = true
  where id = r.id;
end;
$$;
revoke execute on function public.link_person_to_member(uuid, uuid) from public, anon;
grant execute on function public.link_person_to_member(uuid, uuid) to authenticated;

-- 6. Remove a login-less person -------------------------------------------------------------------
-- Returns 'deleted' when nothing names them, else 'anonymised' (name "Removed person", no email,
-- no job title, inactive and not bookable; skills and leave removed).
create function public.remove_person(p_resource uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.resources;
begin
  select * into r from public.resources where id = p_resource for update;
  if r.id is null or not private.has_org_role(r.organisation_id, 'manager') then
    raise exception 'Only managers, PMO and admins can remove people.' using errcode = '42501';
  end if;
  if r.profile_id is not null or r.is_placeholder then
    raise exception 'Only people without an ORMO login can be removed here. Remove a member in Settings › Members.'
      using errcode = '22023', hint = 'resource_linked';
  end if;
  if private.resource_reference_count(r.id) = 0 then
    delete from public.resources where id = r.id;
    return 'deleted';
  end if;
  delete from public.resource_skills where resource_id = r.id;
  delete from public.resource_leave where resource_id = r.id;
  update public.resources
  set name = 'Removed person', email = null, job_title = null, line_manager_id = null,
      is_active = false, is_bookable = false
  where id = r.id;
  return 'anonymised';
end;
$$;
revoke execute on function public.remove_person(uuid) from public, anon;
grant execute on function public.remove_person(uuid) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('20261210100000', 'gl_30_people_without_login');

commit;

-- Checks (read-only), run after the commit:
select 'manager policies' as check, count(*)::text as value from pg_policies
 where schemaname = 'public' and tablename = 'resources' and policyname in ('resources_insert_unlinked', 'resources_update_unlinked')
union all select 'email trigger', count(*)::text from pg_trigger where tgname = 'resources_10_unlinked_email'
union all select 'public functions', count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('link_person_to_member', 'remove_person')
union all select 'anon can run them', coalesce(bool_or(has_function_privilege('anon', p.oid, 'execute')), false)::text
 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('link_person_to_member', 'remove_person')
union all select 'history row', count(*)::text from supabase_migrations.schema_migrations where version = '20261210100000';
-- Expected: manager policies 2, email trigger 1, public functions 2, anon can run them false, history row 1.
