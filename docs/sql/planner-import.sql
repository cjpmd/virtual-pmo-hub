-- Planner import (one-way). Applied to production by Chris in the SQL editor on 14/12/2026
-- (recorded 20261212230000; the editor also switched RLS on for the two private tables).
-- Run in the SQL editor as one script; it is additive only (new tables, one new nullable column on
-- project_buckets, new functions and triggers, one cron job). Same text as
-- supabase/migrations/20261212230000_planner_import.sql. Setup steps: docs/planner-import.md.
--
-- Decisions taken in this build (change any before applying):
--   D1 Delegated permissions only (Tasks.Read, User.ReadBasic.All), each person connects their own
--      work account; no application permissions, so no tenant-wide access for ORMO.
--   D2 Refresh tokens encrypted in the edge function (AES-GCM, PLANNER_TOKEN_KEY), ciphertext in a
--      private table, instead of Supabase Vault (keeps it testable on the local Postgres).
--   D3 Who links, syncs and unlinks: anyone who can edit the project (contributor and above, or a
--      contribute share), while the organisation is writable.
--   D4 Planner owns title, status, %, dates, bucket, priority, deletion and assignees of synced
--      tasks; ORMO-only fields stay editable. Plan › Tasks is read-only for a linked project.
--   D5 Assignees matched by email to existing people; anyone missing is added as a person without
--      an ORMO login (GL-30) with their Microsoft name, unless an admin switches that off in
--      Settings › Integrations (organisations.settings.planner.create_people, default on).
--   D6 Tasks deleted in Planner are soft-deleted in ORMO; unlinking keeps tasks as native tasks.
--   D7 Every 15 minutes (vpmo-planner-sync), plans not synced for 10 minutes, 25 per run.
--
-- Checks after applying (read-only):
--   select count(*) from public.planner_plan_imports;                        -- 0
--   select public.planner_settings(id) from public.organisations limit 1;   -- null unless you're a member
--   select jobname, schedule from cron.job where jobname = 'vpmo-planner-sync';
--   select has_function_privilege('authenticated', 'public.planner_apply_sync(uuid,text,jsonb,jsonb,jsonb)', 'execute'); -- false

-- Planner import (build plan Phase 5, one-way): pull Microsoft Planner Basic plans into ORMO as
-- projects and keep their tasks up to date. Planner is the source of truth for the synced task
-- fields; nothing is written back to Microsoft. Proposal and decisions: docs/sql/planner-import.sql.
--
-- Pieces:
--   private.planner_accounts       one Microsoft account per person: tenant, object id, the refresh
--                                  token encrypted by the edge function (AES-GCM, PLANNER_TOKEN_KEY;
--                                  the database never sees it in clear). No grants: service role only.
--   private.planner_oauth_states   short-lived sign-in state (hashed) and PKCE verifier.
--   public.planner_plan_imports    one row per project fed from a plan (unique per organisation and
--                                  plan), synced as the person who linked it. Read by workspace
--                                  members (and project shares); written only by the RPCs below.
--   project_buckets.external_id    the Planner bucket id, so renamed buckets keep their tasks.
--   Assignees                      matched to people by email; anyone missing is added as a person
--                                  without an ORMO login (GL-30) unless an admin switches it off
--                                  (organisations.settings.planner.create_people, default on).
--   work_items_15_planner_managed  people can't change the Planner-owned fields of a synced task
--                                  (hint planner_managed); ORMO-only fields (milestone, sprint, story
--                                  points, labels, rank) stay editable.
--   private.run_planner_sync()     every 15 minutes, calls the planner-sync edge function through the
--                                  Vault secret planner_sync_url (same key as report-notify).
-- Unlinking keeps every task as an ordinary ORMO task. Nothing here deletes customer data.

-- 1. Accounts and sign-in state (private, service role only) --------------------------------------

create table private.planner_accounts (
  profile_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id text not null,
  object_id text not null,
  username text,
  display_name text,
  refresh_token_enc text not null,
  scopes text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_error text,
  last_error_at timestamptz
);
comment on table private.planner_accounts is
  'Planner import: a person''s Microsoft account for reading Planner (delegated). refresh_token_enc is AES-GCM ciphertext made by the planner-sync edge function; the key never reaches the database.';
revoke all on private.planner_accounts from public, anon, authenticated;

create table private.planner_oauth_states (
  state_hash text primary key,
  profile_id uuid not null references auth.users (id) on delete cascade,
  code_verifier text not null,
  redirect_uri text not null,
  expires_at timestamptz not null default now() + interval '15 minutes'
);
create index planner_oauth_states_profile_idx on private.planner_oauth_states (profile_id);
revoke all on private.planner_oauth_states from public, anon, authenticated;

-- 2. Plan links -----------------------------------------------------------------------------------

create table public.planner_plan_imports (
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null primary key,
  plan_id text not null check (length(plan_id) between 1 and 200),
  group_id text,
  plan_title text not null default '' check (length(plan_title) <= 500),
  sync_as_profile_id uuid,
  status text not null default 'active' check (status in ('active', 'needs_connection', 'failing')),
  last_synced_at timestamptz,
  last_error text,
  task_count integer not null default 0,
  unmatched_assignees integer not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (organisation_id, sync_as_profile_id)
    references public.organisation_members (organisation_id, profile_id) on delete set null (sync_as_profile_id),
  unique (organisation_id, plan_id)
);
comment on table public.planner_plan_imports is
  'Planner import: a project whose tasks come from a Microsoft Planner Basic plan (one-way). Written only by link_planner_plan, unlink_planner_plan, use_my_planner_account and the planner-sync edge function.';
create index planner_plan_imports_workspace_idx on public.planner_plan_imports (workspace_id, organisation_id);
create index planner_plan_imports_sync_as_idx on public.planner_plan_imports (organisation_id, sync_as_profile_id);
create index planner_plan_imports_created_by_idx on public.planner_plan_imports (created_by);
create index planner_plan_imports_due_idx on public.planner_plan_imports (last_synced_at nulls first) where status <> 'needs_connection';

create trigger planner_plan_imports_00_tenant_guard before insert or update on public.planner_plan_imports
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger planner_plan_imports_updated_at before update on public.planner_plan_imports
  for each row execute function private.set_updated_at();
create trigger planner_plan_imports_audit after insert or delete on public.planner_plan_imports
  for each row execute function private.audit_row_change();
create trigger zz_org_read_only before insert or update or delete on public.planner_plan_imports
  for each row execute function private.enforce_org_writable();

alter table public.planner_plan_imports enable row level security;
revoke all on public.planner_plan_imports from anon, authenticated;
grant select on public.planner_plan_imports to authenticated;
create policy planner_plan_imports_select on public.planner_plan_imports for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));
create policy planner_plan_imports_select_shared on public.planner_plan_imports for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));

-- 3. Planner bucket ids on buckets ----------------------------------------------------------------

alter table public.project_buckets add column external_id text;
create unique index project_buckets_project_external_idx on public.project_buckets (project_id, external_id)
  where external_id is not null;

-- 4. Planner-owned task fields --------------------------------------------------------------------

create function private.is_planner_managed(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.planner_plan_imports i where i.project_id = p_project);
$$;
revoke execute on function private.is_planner_managed(uuid) from public, anon;
grant execute on function private.is_planner_managed(uuid) to authenticated, service_role;

create function private.planner_managed_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Only people's own writes are checked. The sync (planner_apply_sync, SECURITY DEFINER) and
  -- other definer RPCs run as the function owner.
  if current_user <> 'authenticated' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'INSERT' then
    if new.external_source = 'planner_basic' then
      raise exception 'Tasks from Microsoft Planner are added by the sync, not directly.'
        using errcode = '42501', hint = 'planner_managed';
    end if;
    return new;
  end if;
  if old.external_source = 'planner_basic' and private.is_planner_managed(old.project_id)
     and (new.title, new.status, new.percent_complete, new.start_date, new.finish_date, new.bucket_id,
          new.priority, new.deleted_at, new.external_source, new.external_id, new.external_etag)
         is distinct from
         (old.title, old.status, old.percent_complete, old.start_date, old.finish_date, old.bucket_id,
          old.priority, old.deleted_at, old.external_source, old.external_id, old.external_etag) then
    raise exception 'This task comes from Microsoft Planner. Change it in Planner and ORMO PMO will pick it up at the next sync.'
      using errcode = '42501', hint = 'planner_managed';
  end if;
  return new;
end;
$$;
revoke execute on function private.planner_managed_guard() from public, anon;

create trigger work_items_15_planner_managed before insert or update on public.work_items
  for each row execute function private.planner_managed_guard();

create function private.planner_assignee_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_item uuid := case when tg_op = 'DELETE' then old.work_item_id else new.work_item_id end;
begin
  if current_user <> 'authenticated' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if exists (select 1 from public.work_items w
             join public.planner_plan_imports i on i.project_id = w.project_id
             where w.id = v_item and w.external_source = 'planner_basic') then
    raise exception 'Assignees of a Microsoft Planner task are changed in Planner.'
      using errcode = '42501', hint = 'planner_managed';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke execute on function private.planner_assignee_guard() from public, anon;

create trigger work_item_assignees_15_planner_managed before insert or delete on public.work_item_assignees
  for each row execute function private.planner_assignee_guard();

-- 4b. Organisation setting: add unmatched Planner assignees as people ------------------------------

-- organisations.settings.planner.create_people; on unless an admin switches it off.
create function private.planner_creates_people(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (o.settings #>> '{planner,create_people}')::boolean
                   from public.organisations o where o.id = p_org), true);
$$;
revoke execute on function private.planner_creates_people(uuid) from public, anon;

create function public.planner_settings(p_org uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_org = any ((select private.my_org_ids())::uuid[])
    then jsonb_build_object('create_people', private.planner_creates_people(p_org)) end;
$$;
revoke execute on function public.planner_settings(uuid) from public, anon;
grant execute on function public.planner_settings(uuid) to authenticated;

create function public.set_planner_create_people(p_org uuid, p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (p_org = any ((select private.my_org_ids('admin'))::uuid[])) then
    raise exception 'Only organisation admins can change this.' using errcode = '42501';
  end if;
  update public.organisations
     set settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{planner}',
                              coalesce(settings -> 'planner', '{}'::jsonb) || jsonb_build_object('create_people', coalesce(p_on, true)))
   where id = p_org;
  return jsonb_build_object('create_people', coalesce(p_on, true));
end;
$$;
revoke execute on function public.set_planner_create_people(uuid, boolean) from public, anon;
grant execute on function public.set_planner_create_people(uuid, boolean) to authenticated;

-- 5. People's RPCs --------------------------------------------------------------------------------

-- The caller's own Microsoft account for Planner, if any. Never returns the token.
create function public.planner_my_account()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when a.profile_id is null then jsonb_build_object('connected', false)
    else jsonb_build_object('connected', true, 'username', a.username, 'display_name', a.display_name,
                            'tenant_id', a.tenant_id, 'connected_at', a.connected_at,
                            'last_error', a.last_error, 'last_error_at', a.last_error_at) end
  from (select (select auth.uid()) as uid) me
  left join private.planner_accounts a on a.profile_id = me.uid;
$$;
revoke execute on function public.planner_my_account() from public, anon;
grant execute on function public.planner_my_account() to authenticated;

-- Forget the caller's Microsoft account. Plans synced as them wait for someone to take them over.
create function public.disconnect_planner()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  delete from private.planner_accounts where profile_id = (select auth.uid());
  delete from private.planner_oauth_states where profile_id = (select auth.uid());
  update public.planner_plan_imports
     set status = 'needs_connection', last_error = 'The person who linked this plan disconnected their Microsoft account.'
   where sync_as_profile_id = (select auth.uid());
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.disconnect_planner() from public, anon;
grant execute on function public.disconnect_planner() to authenticated;

-- Whether the caller may link, sync or unlink this project (edits it, organisation writable).
create function public.planner_can_manage(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select private.can_edit_project(p.id) and private.organisation_is_writable(p.organisation_id)
    from public.projects p where p.id = p_project
  ), false);
$$;
revoke execute on function public.planner_can_manage(uuid) from public, anon;
grant execute on function public.planner_can_manage(uuid) to authenticated, service_role;

-- Link a project to a Planner plan, synced as the caller. The plan's tasks arrive at the first sync.
create function public.link_planner_plan(p_project uuid, p_plan_id text, p_plan_title text, p_group_id text default null)
returns public.planner_plan_imports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project public.projects;
  v_row public.planner_plan_imports;
begin
  select * into v_project from public.projects where id = p_project;
  if v_project.id is null or not private.can_edit_project(p_project) then
    raise exception 'Project not found, or you can''t edit it.' using errcode = '42501';
  end if;
  if not exists (select 1 from private.planner_accounts where profile_id = (select auth.uid())) then
    raise exception 'Connect your Microsoft account first.' using errcode = 'P0001', hint = 'planner_not_connected';
  end if;
  if coalesce(trim(p_plan_id), '') = '' then
    raise exception 'Choose a plan.' using errcode = '22023';
  end if;
  if exists (select 1 from public.planner_plan_imports where project_id = p_project) then
    raise exception 'This project is already linked to a Planner plan.' using errcode = 'P0001', hint = 'planner_project_linked';
  end if;
  if exists (select 1 from public.planner_plan_imports
             where organisation_id = v_project.organisation_id and plan_id = trim(p_plan_id)) then
    raise exception 'That plan is already linked to another project.' using errcode = 'P0001', hint = 'planner_plan_linked';
  end if;
  if exists (select 1 from public.work_items where project_id = p_project and external_source = 'planner_basic') then
    raise exception 'This project still has tasks from an earlier Planner link.' using errcode = 'P0001', hint = 'planner_project_linked';
  end if;

  insert into public.planner_plan_imports (organisation_id, workspace_id, project_id, plan_id, group_id, plan_title, sync_as_profile_id)
  values (v_project.organisation_id, v_project.workspace_id, p_project, trim(p_plan_id), nullif(trim(p_group_id), ''),
          left(coalesce(trim(p_plan_title), ''), 500), (select auth.uid()))
  returning * into v_row;
  update public.projects set task_source = 'planner_basic' where id = p_project and task_source <> 'planner_basic';
  return v_row;
end;
$$;
revoke execute on function public.link_planner_plan(uuid, text, text, text) from public, anon;
grant execute on function public.link_planner_plan(uuid, text, text, text) to authenticated;

-- Stop syncing. Tasks stay as ordinary ORMO tasks (editable); nothing is deleted.
create function public.unlink_planner_plan(p_project uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not private.can_edit_project(p_project)
     or not exists (select 1 from public.planner_plan_imports where project_id = p_project) then
    raise exception 'Project not found, or you can''t edit it.' using errcode = '42501';
  end if;
  delete from public.planner_plan_imports where project_id = p_project;
  update public.work_items
     set external_source = null, external_id = null, external_etag = null
   where project_id = p_project and external_source = 'planner_basic';
  get diagnostics v_count = row_count;
  update public.project_buckets set external_id = null where project_id = p_project and external_id is not null;
  update public.projects set task_source = 'native' where id = p_project and task_source = 'planner_basic';
  return v_count;
end;
$$;
revoke execute on function public.unlink_planner_plan(uuid) from public, anon;
grant execute on function public.unlink_planner_plan(uuid) to authenticated;

-- Sync a linked plan as the caller from now on (when the person who linked it left or disconnected).
create function public.use_my_planner_account(p_project uuid)
returns public.planner_plan_imports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.planner_plan_imports;
begin
  if not private.can_edit_project(p_project)
     or not exists (select 1 from public.planner_plan_imports where project_id = p_project) then
    raise exception 'Project not found, or you can''t edit it.' using errcode = '42501';
  end if;
  if not exists (select 1 from private.planner_accounts where profile_id = (select auth.uid())) then
    raise exception 'Connect your Microsoft account first.' using errcode = 'P0001', hint = 'planner_not_connected';
  end if;
  update public.planner_plan_imports
     set sync_as_profile_id = (select auth.uid()), status = 'active', last_error = null
   where project_id = p_project
  returning * into v_row;
  return v_row;
end;
$$;
revoke execute on function public.use_my_planner_account(uuid) from public, anon;
grant execute on function public.use_my_planner_account(uuid) to authenticated;

-- 6. Service-role RPCs (planner-sync edge function) -------------------------------------------------

create function public.planner_save_oauth_state(p_profile uuid, p_state_hash text, p_code_verifier text, p_redirect_uri text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.planner_oauth_states where expires_at < now() or profile_id = p_profile;
  insert into private.planner_oauth_states (state_hash, profile_id, code_verifier, redirect_uri)
  values (p_state_hash, p_profile, p_code_verifier, p_redirect_uri);
$$;

-- Returns the state once (it is deleted) for the same person, while it hasn't expired.
create function public.planner_take_oauth_state(p_profile uuid, p_state_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row private.planner_oauth_states;
begin
  delete from private.planner_oauth_states
   where state_hash = p_state_hash and profile_id = p_profile
  returning * into v_row;
  if v_row.state_hash is null or v_row.expires_at < now() then
    return null;
  end if;
  return jsonb_build_object('code_verifier', v_row.code_verifier, 'redirect_uri', v_row.redirect_uri);
end;
$$;

create function public.planner_save_account(p_profile uuid, p_tenant text, p_object text, p_username text,
                                            p_display_name text, p_token_enc text, p_scopes text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.planner_accounts as a (profile_id, tenant_id, object_id, username, display_name, refresh_token_enc, scopes)
  values (p_profile, p_tenant, p_object, p_username, p_display_name, p_token_enc, p_scopes)
  on conflict (profile_id) do update
    set tenant_id = excluded.tenant_id, object_id = excluded.object_id, username = excluded.username,
        display_name = excluded.display_name, refresh_token_enc = excluded.refresh_token_enc,
        scopes = excluded.scopes, connected_at = now(), updated_at = now(), last_error = null, last_error_at = null;
  -- Plans this person linked can sync again.
  update public.planner_plan_imports set status = 'active', last_error = null
   where sync_as_profile_id = p_profile and status = 'needs_connection';
$$;

create function public.planner_account_token(p_profile uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('token_enc', a.refresh_token_enc, 'tenant_id', a.tenant_id)
  from private.planner_accounts a where a.profile_id = p_profile;
$$;

-- Store a rotated refresh token, or record that the account stopped working (p_token_enc null).
-- A dead account marks the plans synced as that person needs_connection.
create function public.planner_account_update(p_profile uuid, p_token_enc text, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token_enc is not null then
    update private.planner_accounts set refresh_token_enc = p_token_enc, updated_at = now(),
           last_error = null, last_error_at = null
     where profile_id = p_profile;
  else
    update private.planner_accounts set last_error = left(p_error, 1000), last_error_at = now(), updated_at = now()
     where profile_id = p_profile;
    update public.planner_plan_imports
       set status = 'needs_connection', last_error = left(coalesce(p_error, 'Microsoft sign-in expired.'), 1000)
     where sync_as_profile_id = p_profile;
  end if;
end;
$$;

-- Plans to sync: one project (p_project) or every plan not synced for p_min_age, oldest first.
-- Skips read-only organisations and plans with nobody to sync as.
create function public.planner_sync_targets(p_project uuid default null, p_min_age interval default interval '10 minutes', p_limit integer default 25)
returns table (project_id uuid, organisation_id uuid, plan_id text, sync_as_profile_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.planner_plan_imports i
     set status = 'needs_connection',
         last_error = 'Nobody is connected to sync this plan. Someone who can edit the project can choose "Use my Microsoft account".'
   where i.status <> 'needs_connection'
     and (p_project is null or i.project_id = p_project)
     and (i.sync_as_profile_id is null
          or not exists (select 1 from private.planner_accounts a where a.profile_id = i.sync_as_profile_id));
  return query
    select i.project_id, i.organisation_id, i.plan_id, i.sync_as_profile_id
    from public.planner_plan_imports i
    join public.projects p on p.id = i.project_id
    where i.status <> 'needs_connection'
      and p.archived_at is null
      and private.organisation_is_writable(i.organisation_id)
      and (case when p_project is not null then i.project_id = p_project
                else i.last_synced_at is null or i.last_synced_at < now() - p_min_age end)
    order by i.last_synced_at nulls first
    limit greatest(1, least(coalesce(p_limit, 25), 200));
end;
$$;

create function public.planner_sync_failed(p_project uuid, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.planner_plan_imports
     set status = 'failing', last_error = left(coalesce(p_error, 'Sync failed.'), 1000), last_synced_at = now()
   where project_id = p_project;
$$;

-- Apply one plan's state. p_buckets: [{id, name, order}]; p_tasks: [{id, etag, title, bucket_id,
-- percent, priority (0-10), start (date), due (date), order (number), assignees: [graph user id]}];
-- p_users: {graph user id: {email, name}} (a plain email string is accepted too). Tasks no longer in
-- the plan are soft-deleted. Assignees are matched to the organisation's people by email; anyone
-- not found is added as a person without an ORMO login (GL-30) under their Microsoft name, unless
-- the organisation has switched that off (planner_settings). They take over the record if they
-- join ORMO with that address. Assignees with no usable email are counted as unmatched.
create function public.planner_apply_sync(p_project uuid, p_plan_title text, p_buckets jsonb, p_tasks jsonb, p_users jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_link public.planner_plan_imports;
  v_project public.projects;
  b jsonb;
  t jsonb;
  v_bucket uuid;
  v_name text;
  v_n integer;
  v_item uuid;
  v_status public.work_item_status;
  v_priority public.priority;
  v_start date;
  v_due date;
  v_created integer := 0;
  v_updated integer := 0;
  v_removed integer := 0;
  v_unmatched integer := 0;
  v_seen text[] := '{}';
  v_assignee text;
  v_resource uuid;
  v_resources uuid[];
  v_email text;
  v_display text;
  v_create boolean;
  v_people integer := 0;
begin
  select * into v_link from public.planner_plan_imports where project_id = p_project for update;
  if v_link.project_id is null then
    raise exception 'Plan link not found' using errcode = 'P0002';
  end if;
  select * into v_project from public.projects where id = p_project;
  v_create := private.planner_creates_people(v_project.organisation_id);
  if jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) > 10000
     or jsonb_typeof(p_buckets) <> 'array' or jsonb_array_length(p_buckets) > 500 then
    raise exception 'Invalid plan payload' using errcode = '22023';
  end if;

  -- Buckets: match by Planner id, then by an unlinked bucket with the same name; else create.
  for b in select value from jsonb_array_elements(p_buckets) loop
    v_name := left(coalesce(nullif(trim(b ->> 'name'), ''), 'Bucket'), 200);
    select id into v_bucket from public.project_buckets where project_id = p_project and external_id = b ->> 'id';
    if v_bucket is null then
      select id into v_bucket from public.project_buckets
       where project_id = p_project and name = v_name and external_id is null;
    end if;
    if v_bucket is not null then
      -- Rename only when the new name is free (Planner allows duplicate bucket names; ORMO doesn't).
      update public.project_buckets set external_id = b ->> 'id', sort_order = coalesce((b ->> 'order')::integer, sort_order),
             name = case when name = v_name or exists (select 1 from public.project_buckets x
                          where x.project_id = p_project and x.name = v_name and x.id <> v_bucket) then name else v_name end
       where id = v_bucket;
    else
      v_n := 1;
      while exists (select 1 from public.project_buckets where project_id = p_project
                    and name = case when v_n = 1 then v_name else v_name || ' (' || v_n || ')' end) loop
        v_n := v_n + 1;
      end loop;
      insert into public.project_buckets (organisation_id, workspace_id, project_id, name, sort_order, external_id)
      values (v_project.organisation_id, v_project.workspace_id, p_project,
              case when v_n = 1 then v_name else v_name || ' (' || v_n || ')' end,
              coalesce((b ->> 'order')::integer, 0), b ->> 'id');
    end if;
    v_bucket := null;
  end loop;

  -- Tasks.
  for t in select value from jsonb_array_elements(p_tasks) loop
    continue when coalesce(t ->> 'id', '') = '';
    v_seen := v_seen || (t ->> 'id');
    v_status := case when coalesce((t ->> 'percent')::integer, 0) >= 100 then 'done'
                     when coalesce((t ->> 'percent')::integer, 0) > 0 then 'in_progress'
                     else 'not_started' end::public.work_item_status;
    v_priority := case when (t ->> 'priority')::integer <= 1 then 'critical'
                       when (t ->> 'priority')::integer <= 4 then 'high'
                       when (t ->> 'priority')::integer <= 7 then 'moderate'
                       else 'low' end::public.priority;
    v_start := nullif(t ->> 'start', '')::date;
    v_due := nullif(t ->> 'due', '')::date;
    if v_start is not null and v_due is not null and v_due < v_start then
      v_start := v_due;
    end if;
    select id into v_bucket from public.project_buckets where project_id = p_project and external_id = t ->> 'bucket_id';

    select id into v_item from public.work_items
     where project_id = p_project and external_source = 'planner_basic' and external_id = t ->> 'id';
    if v_item is null then
      insert into public.work_items (organisation_id, workspace_id, project_id, bucket_id, title, status, priority,
                                     start_date, finish_date, percent_complete, backlog_rank,
                                     external_source, external_id, external_etag)
      values (v_project.organisation_id, v_project.workspace_id, p_project, v_bucket,
              left(coalesce(nullif(trim(t ->> 'title'), ''), 'Untitled task'), 500), v_status, v_priority,
              v_start, v_due, least(100, greatest(0, coalesce((t ->> 'percent')::integer, 0))),
              coalesce((t ->> 'order')::numeric, 0), 'planner_basic', t ->> 'id', t ->> 'etag')
      returning id into v_item;
      v_created := v_created + 1;
    elsif (select w.external_etag is distinct from t ->> 'etag' or w.deleted_at is not null
           from public.work_items w where w.id = v_item) then
      update public.work_items
         set bucket_id = v_bucket,
             title = left(coalesce(nullif(trim(t ->> 'title'), ''), 'Untitled task'), 500),
             status = v_status, priority = v_priority, start_date = v_start, finish_date = v_due,
             percent_complete = least(100, greatest(0, coalesce((t ->> 'percent')::integer, 0))),
             backlog_rank = coalesce((t ->> 'order')::numeric, backlog_rank),
             external_etag = t ->> 'etag', deleted_at = null
       where id = v_item;
      v_updated := v_updated + 1;
    else
      -- Unchanged in Planner: only the order and bucket may have moved with another task.
      update public.work_items set backlog_rank = coalesce((t ->> 'order')::numeric, backlog_rank), bucket_id = v_bucket
       where id = v_item and (backlog_rank is distinct from coalesce((t ->> 'order')::numeric, backlog_rank)
                              or bucket_id is distinct from v_bucket);
    end if;

    -- Assignees: the organisation's people with the same email (active first); else a new
    -- person without a login, named as in Microsoft.
    v_resources := '{}';
    for v_assignee in select jsonb_array_elements_text(coalesce(t -> 'assignees', '[]'::jsonb)) loop
      if jsonb_typeof(p_users -> v_assignee) = 'object' then
        v_email := lower(btrim(p_users -> v_assignee ->> 'email'));
        v_display := left(nullif(btrim(p_users -> v_assignee ->> 'name'), ''), 200);
      else
        v_email := lower(btrim(p_users ->> v_assignee));
        v_display := null;
      end if;
      if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
        v_email := null;
      end if;
      if v_email is not null then
        select r.id into v_resource from public.resources r
         where r.organisation_id = v_project.organisation_id and not r.is_placeholder
           and lower(r.email) = v_email
         order by r.is_active desc, r.profile_id nulls last limit 1;
        if v_resource is null and v_create then
          insert into public.resources (organisation_id, name, email, is_bookable)
          values (v_project.organisation_id, coalesce(v_display, split_part(v_email, '@', 1)), v_email, true)
          returning id into v_resource;
          v_people := v_people + 1;
        end if;
      end if;
      if v_resource is null then
        v_unmatched := v_unmatched + 1;
      else
        v_resources := v_resources || v_resource;
      end if;
      v_resource := null;
    end loop;
    delete from public.work_item_assignees a where a.work_item_id = v_item and not (a.resource_id = any (v_resources));
    insert into public.work_item_assignees (organisation_id, workspace_id, work_item_id, project_id, resource_id)
    select v_project.organisation_id, v_project.workspace_id, v_item, p_project, r
    from (select distinct unnest(v_resources) as r) x
    on conflict do nothing;
    v_bucket := null;
    v_item := null;
  end loop;

  -- Tasks deleted in Planner.
  update public.work_items set deleted_at = now()
   where project_id = p_project and external_source = 'planner_basic' and deleted_at is null
     and not (external_id = any (v_seen));
  get diagnostics v_removed = row_count;

  update public.planner_plan_imports
     set status = 'active', last_error = null, last_synced_at = now(),
         plan_title = coalesce(left(nullif(trim(p_plan_title), ''), 500), plan_title),
         task_count = cardinality(v_seen), unmatched_assignees = v_unmatched
   where project_id = p_project;

  return jsonb_build_object('created', v_created, 'updated', v_updated, 'removed', v_removed,
                            'tasks', cardinality(v_seen), 'unmatched_assignees', v_unmatched,
                            'people_added', v_people);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.planner_save_oauth_state(uuid,text,text,text)',
    'public.planner_take_oauth_state(uuid,text)',
    'public.planner_save_account(uuid,text,text,text,text,text,text)',
    'public.planner_account_token(uuid)',
    'public.planner_account_update(uuid,text,text)',
    'public.planner_sync_targets(uuid,interval,integer)',
    'public.planner_sync_failed(uuid,text)',
    'public.planner_apply_sync(uuid,text,jsonb,jsonb,jsonb)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- 7. Schedule -------------------------------------------------------------------------------------

create function private.run_planner_sync()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
  v_request bigint;
begin
  if not exists (select 1 from public.planner_plan_imports
                 where status <> 'needs_connection'
                   and (last_synced_at is null or last_synced_at < now() - interval '10 minutes')) then
    return null;
  end if;
  if to_regnamespace('net') is null or to_regclass('vault.decrypted_secrets') is null then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'planner_sync_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_key using 'report_notify_service_key';
  if v_url is null or v_key is null then
    raise warning 'planner-sync: Vault secrets planner_sync_url / report_notify_service_key are not set';
    return null;
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := 120000)'
    into v_request
    using v_url, jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
          jsonb_build_object('action', 'scheduled');
  return v_request;
end;
$$;
revoke execute on function private.run_planner_sync() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vpmo-planner-sync', '*/15 * * * *', 'select private.run_planner_sync()');
  end if;
end $$;
