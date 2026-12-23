-- Planner two-way sync, part A: foundations (proposal for Chris's approval; NOT applied).
-- Design: docs/design/planner-sync-modes.md (decisions D1–D8 approved 23/12/2026).
-- Migration name when approved: 2026122312xxxx_planner_two_way_a.
--
-- Additive only: new columns, new tables, new functions, and `create or replace` of the two
-- Planner guard functions and planner_settings. No drop, delete or truncate.
--
-- What part A does
--   planner_plan_imports.sync_mode      'read_only' (today's behaviour, the default, D6),
--                                       'two_way_ormo' or 'two_way_planner'. "Import once" isn't a
--                                       mode: it imports and then unlinks (front end, no SQL).
--   organisations.settings.planner.two_way_allowed
--                                       off by default; organisation admins switch it on (D2).
--   set_planner_sync_mode(project, mode)
--                                       anyone who can edit the project (D3); two-way only when the
--                                       organisation allows it and the account syncing the plan was
--                                       granted Tasks.ReadWrite (hint planner_write_scope).
--   Guards                              in two-way modes people can edit synced tasks and their
--                                       assignees; in read-only mode nothing changes.
--   private.planner_task_state          the last values both sides agreed on, per task (the base of
--                                       the three-way merge), written only by the sync.
--   private.planner_outbox              ORMO changes waiting to go to Planner, queued by a trigger on
--                                       people's edits to synced tasks in two-way projects.
--   public.planner_sync_conflicts       one row per field where both sides changed, with the value
--                                       kept (D8: kept automatically and logged); members read them.
--   Service-role RPCs                   take and finish outbox rows, record the base, log conflicts.
--
-- Part B (with the merge itself, proposed when phase 2 is built): planner_apply_sync gains the
-- three-way merge for two-way projects, the 5-minute pull for them (D7), the 1-minute outbox drain,
-- creates and deletes (D5), assignees, and the "use the other value" RPC on a conflict.
--
-- Tested on the local Postgres (23/12/2026), applied after every migration:
-- supabase/tests/planner_two_way.sql 30 checks; planner_import 54, read_only_mode 46,
-- organisation_purge (176 tables), account_closure 82, project_sharing 54, removed_member 9 and
-- cross_tenant 9,896 (0 leaks) all pass. When applying, add to cross_tenant.sql's function cases:
--   ('set_planner_two_way_allowed(uuid,boolean)', $c$select public.set_planner_two_way_allowed('{a_org}', true)$c$, 'empty', null),
--   ('set_planner_sync_mode(uuid,text)', $c$select public.set_planner_sync_mode('{a_project}', 'read_only')$c$, 'empty', null),
--
-- Cost: the outbox trigger returns at once unless the row is a synced task (external_source =
-- 'planner_basic'), so ordinary task edits pay one comparison.

-- 1. Mode per linked plan ------------------------------------------------------------------------

alter table public.planner_plan_imports
  add column sync_mode text not null default 'read_only'
    check (sync_mode in ('read_only', 'two_way_ormo', 'two_way_planner')),
  add column sync_mode_changed_at timestamptz,
  add column sync_mode_changed_by uuid references public.profiles (id) on delete set null;
create index planner_plan_imports_mode_changed_by_idx on public.planner_plan_imports (sync_mode_changed_by);

create function private.planner_sync_mode(p_project uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select i.sync_mode from public.planner_plan_imports i where i.project_id = p_project;
$$;
revoke execute on function private.planner_sync_mode(uuid) from public, anon;
grant execute on function private.planner_sync_mode(uuid) to authenticated, service_role;

-- 2. Organisation switch (D2) --------------------------------------------------------------------

create function private.planner_two_way_allowed(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((o.settings -> 'planner' ->> 'two_way_allowed')::boolean, false)
  from public.organisations o where o.id = p_org;
$$;
revoke execute on function private.planner_two_way_allowed(uuid) from public, anon;

create or replace function public.planner_settings(p_org uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_org = any ((select private.my_org_ids())::uuid[])
    then jsonb_build_object('create_people', private.planner_creates_people(p_org),
                            'two_way_allowed', coalesce(private.planner_two_way_allowed(p_org), false)) end;
$$;

create function public.set_planner_two_way_allowed(p_org uuid, p_on boolean)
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
                              coalesce(settings -> 'planner', '{}'::jsonb) || jsonb_build_object('two_way_allowed', coalesce(p_on, false)))
   where id = p_org;
  -- Switching it off returns every two-way plan in the organisation to read-only sync.
  if not coalesce(p_on, false) then
    update public.planner_plan_imports
       set sync_mode = 'read_only', sync_mode_changed_at = now(), sync_mode_changed_by = (select auth.uid())
     where organisation_id = p_org and sync_mode <> 'read_only';
  end if;
  return jsonb_build_object('two_way_allowed', coalesce(p_on, false));
end;
$$;
revoke execute on function public.set_planner_two_way_allowed(uuid, boolean) from public, anon;
grant execute on function public.set_planner_two_way_allowed(uuid, boolean) to authenticated;

-- 3. Choosing a project's mode (D3) --------------------------------------------------------------

create function public.set_planner_sync_mode(p_project uuid, p_mode text)
returns public.planner_plan_imports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.planner_plan_imports;
begin
  select * into v_row from public.planner_plan_imports where project_id = p_project;
  if not found or not private.can_edit_project(p_project) then
    raise exception 'Project not found, or you can''t edit it.' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('read_only', 'two_way_ormo', 'two_way_planner') then
    raise exception 'Unknown sync mode.' using errcode = '22023', hint = 'planner_sync_mode';
  end if;
  if p_mode <> 'read_only' then
    if not private.planner_two_way_allowed(v_row.organisation_id) then
      raise exception 'Two-way Planner sync is switched off for this organisation. An admin can switch it on in Settings › Integrations.'
        using errcode = '42501', hint = 'planner_two_way_off';
    end if;
    if not exists (select 1 from private.planner_accounts a
                   where a.profile_id = v_row.sync_as_profile_id
                     and coalesce(a.scopes, '') ~* '(^|\s|/)Tasks\.ReadWrite(\s|$)') then
      raise exception 'The Microsoft account syncing this plan can only read Planner. Reconnect it with permission to write, then try again.'
        using errcode = '42501', hint = 'planner_write_scope';
    end if;
  end if;
  update public.planner_plan_imports
     set sync_mode = p_mode, sync_mode_changed_at = now(), sync_mode_changed_by = (select auth.uid())
   where project_id = p_project
  returning * into v_row;
  return v_row;
end;
$$;
revoke execute on function public.set_planner_sync_mode(uuid, text) from public, anon;
grant execute on function public.set_planner_sync_mode(uuid, text) to authenticated;

-- 4. Guards: two-way projects are editable -------------------------------------------------------

create or replace function private.planner_managed_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Only people's own writes are checked. The sync (SECURITY DEFINER) runs as the function owner.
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
  -- The link columns are the sync's in every mode.
  if old.external_source = 'planner_basic'
     and (new.external_source, new.external_id, new.external_etag)
         is distinct from (old.external_source, old.external_id, old.external_etag) then
    raise exception 'The link to Microsoft Planner is kept by the sync.'
      using errcode = '42501', hint = 'planner_managed';
  end if;
  if old.external_source = 'planner_basic'
     and coalesce(private.planner_sync_mode(old.project_id), 'none') = 'read_only'
     and (new.title, new.status, new.percent_complete, new.start_date, new.finish_date, new.bucket_id,
          new.priority, new.deleted_at)
         is distinct from
         (old.title, old.status, old.percent_complete, old.start_date, old.finish_date, old.bucket_id,
          old.priority, old.deleted_at) then
    raise exception 'This task comes from Microsoft Planner. Change it in Planner and ORMO PMO will pick it up at the next sync.'
      using errcode = '42501', hint = 'planner_managed';
  end if;
  return new;
end;
$$;

create or replace function private.planner_assignee_guard()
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
             where w.id = v_item and w.external_source = 'planner_basic' and i.sync_mode = 'read_only') then
    raise exception 'Assignees of a Microsoft Planner task are changed in Planner.'
      using errcode = '42501', hint = 'planner_managed';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- 5. Base snapshot (private, written only by the sync) -------------------------------------------

create table private.planner_task_state (
  work_item_id uuid primary key references public.work_items (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  planner_task_id text not null,
  etag text,
  base jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now()
);
create index planner_task_state_project_idx on private.planner_task_state (project_id);
comment on table private.planner_task_state is
  'Planner two-way: the field values both sides last agreed on for each synced task (the merge base). Service role only.';
revoke all on private.planner_task_state from public, anon, authenticated;

-- 6. Outbox (private) ----------------------------------------------------------------------------

create table private.planner_outbox (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  work_item_id uuid not null references public.work_items (id) on delete cascade,
  op text not null check (op in ('update', 'assignees')),
  fields text[] not null default '{}',
  queued_by uuid,
  queued_at timestamptz not null default now(),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  sent_at timestamptz
);
create index planner_outbox_due_idx on private.planner_outbox (next_attempt_at) where sent_at is null;
create index planner_outbox_item_idx on private.planner_outbox (work_item_id) where sent_at is null;
create index planner_outbox_project_idx on private.planner_outbox (project_id);
comment on table private.planner_outbox is
  'Planner two-way: people''s edits to synced tasks waiting to be written to Planner. One open row per task and op; fields accumulate. Service role only.';
revoke all on private.planner_outbox from public, anon, authenticated;
revoke all on sequence private.planner_outbox_id_seq from public, anon, authenticated;

-- Called from the two triggers below, which run as the person (so current_user tells a person's
-- edit from the sync's). Refuses anyone who can't edit the project, so a direct call queues nothing
-- the person couldn't cause by editing. private isn't exposed through the API.
create function private.planner_queue(p_project uuid, p_item uuid, p_op text, p_fields text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_edit_project(p_project)
     or not exists (select 1 from public.work_items w where w.id = p_item and w.project_id = p_project
                      and w.external_source = 'planner_basic')
     or coalesce(private.planner_sync_mode(p_project), 'read_only') = 'read_only' then
    return;
  end if;
  update private.planner_outbox
     set fields = (select array_agg(distinct f) from unnest(fields || p_fields) f),
         queued_by = (select auth.uid()), queued_at = now(), next_attempt_at = now()
   where work_item_id = p_item and op = p_op and sent_at is null;
  if not found then
    insert into private.planner_outbox (project_id, work_item_id, op, fields, queued_by)
    values (p_project, p_item, p_op, p_fields, (select auth.uid()));
  end if;
end;
$$;
revoke execute on function private.planner_queue(uuid, uuid, text, text[]) from public, anon;
grant execute on function private.planner_queue(uuid, uuid, text, text[]) to authenticated;

create function private.planner_queue_task_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_fields text[] := '{}';
begin
  if current_user <> 'authenticated' or old.external_source is distinct from 'planner_basic' then
    return null;
  end if;
  if coalesce(private.planner_sync_mode(new.project_id), 'read_only') = 'read_only' then
    return null;
  end if;
  if new.title is distinct from old.title then v_fields := array_append(v_fields, 'title'); end if;
  if new.status is distinct from old.status or new.percent_complete is distinct from old.percent_complete then
    v_fields := array_append(v_fields, 'percent'); end if;
  if new.start_date is distinct from old.start_date then v_fields := array_append(v_fields, 'start'); end if;
  if new.finish_date is distinct from old.finish_date then v_fields := array_append(v_fields, 'due'); end if;
  if new.priority is distinct from old.priority then v_fields := array_append(v_fields, 'priority'); end if;
  if new.bucket_id is distinct from old.bucket_id then v_fields := array_append(v_fields, 'bucket'); end if;
  if new.deleted_at is distinct from old.deleted_at then v_fields := array_append(v_fields, 'deleted'); end if;
  if cardinality(v_fields) > 0 then
    perform private.planner_queue(new.project_id, new.id, 'update', v_fields);
  end if;
  return null;
end;
$$;
revoke execute on function private.planner_queue_task_change() from public, anon;

create trigger work_items_zz_planner_outbox after update on public.work_items
  for each row execute function private.planner_queue_task_change();

create function private.planner_queue_assignee_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_item uuid := case when tg_op = 'DELETE' then old.work_item_id else new.work_item_id end;
  v_project uuid;
begin
  if current_user <> 'authenticated' then return null; end if;
  select w.project_id into v_project from public.work_items w
  where w.id = v_item and w.external_source = 'planner_basic';
  if v_project is not null then
    perform private.planner_queue(v_project, v_item, 'assignees', array['assignees']);
  end if;
  return null;
end;
$$;
revoke execute on function private.planner_queue_assignee_change() from public, anon;

create trigger work_item_assignees_zz_planner_outbox after insert or delete on public.work_item_assignees
  for each row execute function private.planner_queue_assignee_change();

-- 7. Conflicts (members read; written only by the sync) ------------------------------------------

create table public.planner_sync_conflicts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  work_item_id uuid not null,
  field text not null check (field in ('title', 'percent', 'start', 'due', 'priority', 'bucket', 'assignees', 'deleted')),
  ormo_value jsonb,
  planner_value jsonb,
  winner text not null check (winner in ('ormo', 'planner')),
  detected_at timestamptz not null default now(),
  overridden_at timestamptz,
  overridden_by uuid references public.profiles (id) on delete set null,
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (work_item_id) references public.work_items (id) on delete cascade
);
create index planner_sync_conflicts_project_idx on public.planner_sync_conflicts (project_id, detected_at desc);
create index planner_sync_conflicts_workspace_idx on public.planner_sync_conflicts (workspace_id, organisation_id);
create index planner_sync_conflicts_item_idx on public.planner_sync_conflicts (work_item_id);
create index planner_sync_conflicts_overridden_by_idx on public.planner_sync_conflicts (overridden_by);

create trigger planner_sync_conflicts_00_tenant_guard before insert or update on public.planner_sync_conflicts
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger zz_org_read_only before insert or update or delete on public.planner_sync_conflicts
  for each row execute function private.enforce_org_writable();

alter table public.planner_sync_conflicts enable row level security;
revoke all on public.planner_sync_conflicts from anon, authenticated;
grant select on public.planner_sync_conflicts to authenticated;
create policy planner_sync_conflicts_select on public.planner_sync_conflicts for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));
create policy planner_sync_conflicts_select_shared on public.planner_sync_conflicts for select to authenticated
  using (project_id = any ((select private.my_shared_project_ids())::uuid[]));

-- 8. Service-role RPCs for the planner-sync edge function ----------------------------------------

-- Up to p_limit outbox rows that are due, oldest first, for organisations that can be written to.
create function public.planner_outbox_take(p_limit integer default 50)
returns table (id bigint, project_id uuid, work_item_id uuid, op text, fields text[], attempts integer,
               sync_as_profile_id uuid, sync_mode text, plan_id text)
language sql
security definer
set search_path = ''
as $$
  select o.id, o.project_id, o.work_item_id, o.op, o.fields, o.attempts, i.sync_as_profile_id, i.sync_mode, i.plan_id
  from private.planner_outbox o
  join public.planner_plan_imports i on i.project_id = o.project_id
  where o.sent_at is null and o.next_attempt_at <= now()
    and i.sync_mode <> 'read_only' and i.status = 'active'
    and private.organisation_is_writable(i.organisation_id)
  order by o.queued_at
  limit greatest(1, least(coalesce(p_limit, 50), 500));
$$;

-- Marks a row sent (p_error null) or failed; failures back off 1, 2, 4 … minutes, at most an hour.
create function public.planner_outbox_finish(p_id bigint, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.planner_outbox
     set sent_at = case when p_error is null then now() end,
         attempts = attempts + case when p_error is null then 0 else 1 end,
         last_error = left(p_error, 1000),
         next_attempt_at = case when p_error is null then next_attempt_at
                                else now() + least(interval '60 minutes', interval '1 minute' * power(2, attempts)) end
   where id = p_id;
$$;

-- Records the agreed values of a task after a pull or a successful write.
create function public.planner_record_base(p_item uuid, p_planner_task_id text, p_etag text, p_base jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.planner_task_state (work_item_id, project_id, planner_task_id, etag, base, synced_at)
  select w.id, w.project_id, p_planner_task_id, p_etag, coalesce(p_base, '{}'::jsonb), now()
  from public.work_items w where w.id = p_item
  on conflict (work_item_id) do update
    set planner_task_id = excluded.planner_task_id, etag = excluded.etag, base = excluded.base, synced_at = now();
$$;

-- Logs one field both sides changed, and which value was kept (D8).
create function public.planner_log_conflict(p_item uuid, p_field text, p_ormo jsonb, p_planner jsonb, p_winner text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.planner_sync_conflicts (organisation_id, workspace_id, project_id, work_item_id, field, ormo_value, planner_value, winner)
  select p.organisation_id, p.workspace_id, w.project_id, w.id, p_field, p_ormo, p_planner, p_winner
  from public.work_items w join public.projects p on p.id = w.project_id
  where w.id = p_item
  returning id;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.planner_outbox_take(integer)',
    'public.planner_outbox_finish(bigint, text)',
    'public.planner_record_base(uuid, text, text, jsonb)',
    'public.planner_log_conflict(uuid, text, jsonb, jsonb, text)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
