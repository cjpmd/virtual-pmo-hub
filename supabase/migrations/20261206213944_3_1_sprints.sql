-- Work package 3.1 Sprint schema (build plan Phase 3, "option A"). Approved 06/12/2026.
-- Migration supabase/migrations/20261206213944_3_1_sprints.sql (this SQL); applied to production 06/12/2026. Tested on the local
-- Postgres: supabase/tests/sprints.sql (34 checks), cross_tenant.sql, organisation_purge.sql,
-- read_only_mode.sql.
--
-- Additive only: one enum, four tables, one column on work_items, functions, triggers and a
-- pg_cron job. No drop, delete or truncate. The one replaced function,
-- private.log_work_item_events, gains a 'sprint' line and is otherwise unchanged.
--
-- What already exists and is reused (no change needed):
--   work_items.item_type (story | task | bug | spike | milestone_task), story_points,
--   estimated_effort_hours, backlog_rank, done_at (set by work_items_10_done_at when status
--   becomes 'done', cleared when it leaves), work_item_events (append-only, trigger-written),
--   holiday_calendars / holiday_dates (closure days).
--
-- What this adds:
--   A. project_delivery_settings: one row per project, the forecast inputs sprints.ts kept in
--      the browser (approach, work unit, sprint length, baseline, RAG tolerance, plan velocity,
--      estimate defaults).
--   B. sprints: per project; state planned | active | closed; at most one active per project.
--      Name, goal, dates and capacity are edited by project editors through the write helper.
--      State changes only through start_sprint / close_sprint (plain updates of state, and any
--      edit of a closed sprint, are refused). Only a planned sprint with no history can be deleted.
--   C. work_items.sprint_id with a composite FK to sprints (id, project_id), so an item can only
--      join a sprint of its own project. Moving an item into or out of a closed sprint is refused.
--      Sprint moves are logged in work_item_events (field 'sprint').
--   D. sprint_commitments: scope at sprint start (say / do ratio). Written by start_sprint, and by
--      trigger when an item joins (added_after_start) or leaves (removed_at) an active sprint.
--      Clients read only.
--   E. start_sprint(sprint) / close_sprint(sprint, carry_to): SECURITY DEFINER with an explicit
--      can_edit_project check. Close freezes the sprint totals and moves unfinished items to the
--      next sprint or the backlog, writing a 'carry_over' event per item.
--   F. sprint_daily_snapshots: scope, done, in progress and to do per project per London day, in
--      the project's work unit and as item counts. Written by private.capture_sprint_snapshots()
--      from pg_cron at 02:25 UTC (after the 23:05 / 00:05 health refresh and the 02:15 health
--      snapshot). Only projects with delivery settings or at least one sprint. System data, so it
--      keeps capturing for read-only organisations (as health snapshots do).
--   G. private.project_closure_days(project, from, to): the organisation's holiday dates, for the
--      forecast in 3.3. No new table.
--
-- Counting rules (the same in close_sprint and the snapshots):
--   units = story_points (points), 1 (tasks) or estimated_effort_hours (effort_hours); a missing
--   estimate counts 0. Deleted items (deleted_at) and cancelled items are out of scope. Done =
--   status 'done'. In progress = status_category 'in_progress'. To do = the rest.
--
-- Tenant rules: every table has organisation_id and workspace_id with composite FKs, RLS
-- (is_workspace_member to read, can_edit_project to write, as work_items), the tenant guard and
-- the zz_org_read_only trigger. New private functions have execute revoked from public and anon.
-- The purge (catalog-generated) and the GL-11b export (catalog-generated) pick the tables up.
-- cross_tenant.sql has cases for start_sprint and close_sprint.

-- =====================================================================================
-- A. Delivery settings per project
-- =====================================================================================
create type public.sprint_state as enum ('planned', 'active', 'closed');

create table public.project_delivery_settings (
  project_id uuid primary key,
  organisation_id uuid not null,
  workspace_id uuid not null,
  approach text not null default 'agile' check (approach in ('agile', 'waterfall', 'hybrid')),
  work_unit text not null default 'points' check (work_unit in ('points', 'tasks', 'effort_hours')),
  sprint_length_days integer not null default 14 check (sprint_length_days between 1 and 90),
  baseline_scope numeric(10,2) check (baseline_scope >= 0),
  baseline_start date,
  baseline_periods integer check (baseline_periods between 1 and 520),
  rag_tolerance_days integer not null default 10 check (rag_tolerance_days between 0 and 365),
  plan_velocity numeric(10,2) check (plan_velocity > 0),
  estimate_defaults jsonb not null default '{}'::jsonb
    check (jsonb_typeof(estimate_defaults) = 'object' and pg_column_size(estimate_defaults) < 4096),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_by uuid default auth.uid(),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (created_by) references public.profiles (id) on delete set null,
  foreign key (updated_by) references public.profiles (id) on delete set null
);
comment on table public.project_delivery_settings is
  'Sprint and forecast inputs per project (3.1). Baseline columns feed the forecast engine in 3.3.';
create index project_delivery_settings_workspace_idx on public.project_delivery_settings (workspace_id, organisation_id);
create index project_delivery_settings_organisation_idx on public.project_delivery_settings (organisation_id);
create index project_delivery_settings_project_ws_idx on public.project_delivery_settings (project_id, workspace_id);
create index project_delivery_settings_created_by_idx on public.project_delivery_settings (created_by);
create index project_delivery_settings_updated_by_idx on public.project_delivery_settings (updated_by);
create trigger project_delivery_settings_00_tenant_guard before insert or update on public.project_delivery_settings
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger project_delivery_settings_updated_at before update on public.project_delivery_settings
  for each row execute function private.set_updated_at();
create trigger zz_org_read_only before insert or update or delete on public.project_delivery_settings
  for each row execute function private.enforce_org_writable();
alter table public.project_delivery_settings enable row level security;
revoke all on public.project_delivery_settings from anon, authenticated;
grant select, insert, update on public.project_delivery_settings to authenticated;
create policy project_delivery_settings_select on public.project_delivery_settings for select to authenticated
  using (private.is_workspace_member(workspace_id));
create policy project_delivery_settings_insert on public.project_delivery_settings for insert to authenticated
  with check (private.can_edit_project(project_id));
create policy project_delivery_settings_update on public.project_delivery_settings for update to authenticated
  using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id));

-- updated_by follows the writer (existing helper).
create trigger project_delivery_settings_updated_by before update on public.project_delivery_settings
  for each row execute function private.set_updated_by();

-- =====================================================================================
-- B. Sprints
-- =====================================================================================
create table public.sprints (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  name text not null check (btrim(name) <> '' and length(name) <= 120),
  goal text check (length(goal) <= 2000),
  start_date date not null,
  end_date date not null,
  state public.sprint_state not null default 'planned',
  capacity_units numeric(10,2) check (capacity_units >= 0),
  -- Frozen on close (close_sprint); null until then.
  committed_units numeric(10,2),
  completed_units numeric(10,2),
  added_units numeric(10,2),
  removed_units numeric(10,2),
  started_at timestamptz,
  started_by uuid,
  closed_at timestamptz,
  closed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (created_by) references public.profiles (id) on delete set null,
  foreign key (started_by) references public.profiles (id) on delete set null,
  foreign key (closed_by) references public.profiles (id) on delete set null,
  unique (id, project_id),
  unique (id, workspace_id),
  unique (project_id, name),
  check (end_date >= start_date),
  check ((state = 'planned') = (started_at is null)),
  check ((state = 'closed') = (closed_at is not null))
);
create unique index sprints_one_active_per_project on public.sprints (project_id) where state = 'active';
create index sprints_workspace_idx on public.sprints (workspace_id, organisation_id);
create index sprints_organisation_idx on public.sprints (organisation_id);
create index sprints_project_ws_idx on public.sprints (project_id, workspace_id);
create index sprints_project_start_idx on public.sprints (project_id, start_date);
create index sprints_created_by_idx on public.sprints (created_by);
create index sprints_started_by_idx on public.sprints (started_by);
create index sprints_closed_by_idx on public.sprints (closed_by);
create trigger sprints_00_tenant_guard before insert or update on public.sprints
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger sprints_updated_at before update on public.sprints
  for each row execute function private.set_updated_at();
create trigger zz_org_read_only before insert or update or delete on public.sprints
  for each row execute function private.enforce_org_writable();
alter table public.sprints enable row level security;
revoke all on public.sprints from anon, authenticated;
grant select, insert, update, delete on public.sprints to authenticated;
create policy sprints_select on public.sprints for select to authenticated
  using (private.is_workspace_member(workspace_id));
create policy sprints_insert on public.sprints for insert to authenticated
  with check (private.can_edit_project(project_id));
create policy sprints_update on public.sprints for update to authenticated
  using (private.can_edit_project(project_id)) with check (private.can_edit_project(project_id));
create policy sprints_delete on public.sprints for delete to authenticated
  using (private.can_edit_project(project_id));

-- Clients create planned sprints and edit name, goal, dates and capacity; state and the frozen
-- columns move only inside start_sprint / close_sprint (which run as the function owner, so
-- current_user is not 'authenticated' there). A closed sprint is read-only. Only a planned sprint
-- with no commitments can be deleted (items in it fall back to the backlog via the FK).
-- SECURITY INVOKER on purpose: current_user must be the caller ('authenticated' for a client
-- write, the owner inside the two RPCs), as in the business case status trigger.
create function private.sprints_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.in_purge() then return case when tg_op = 'DELETE' then old else new end; end if;  -- GL-11
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then return old; end if;                       -- project cascade

  if tg_op = 'INSERT' then
    if current_user = 'authenticated' then
      new.state := 'planned';
      new.committed_units := null; new.completed_units := null;
      new.added_units := null; new.removed_units := null;
      new.started_at := null; new.started_by := null; new.closed_at := null; new.closed_by := null;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.state <> 'planned' or exists (select 1 from public.sprint_commitments c where c.sprint_id = old.id) then
      raise exception 'Only a sprint that hasn''t started can be deleted.'
        using errcode = 'P0001', hint = 'sprint_started';
    end if;
    return old;
  end if;

  -- UPDATE
  if current_user = 'authenticated' then
    if old.state = 'closed' then
      raise exception 'This sprint is closed and can''t be changed.'
        using errcode = 'P0001', hint = 'sprint_closed';
    end if;
    if (new.state, new.committed_units, new.completed_units, new.added_units, new.removed_units,
        new.started_at, new.started_by, new.closed_at, new.closed_by)
       is distinct from
       (old.state, old.committed_units, old.completed_units, old.added_units, old.removed_units,
        old.started_at, old.started_by, old.closed_at, old.closed_by) then
      raise exception 'Start or close a sprint with Start sprint / Close sprint.'
        using errcode = 'P0001', hint = 'sprint_state_rpc';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.sprints_guard() from public, anon;
create trigger sprints_05_guard before insert or update or delete on public.sprints
  for each row execute function private.sprints_guard();

-- =====================================================================================
-- C. work_items.sprint_id
-- =====================================================================================
alter table public.work_items add column sprint_id uuid;
alter table public.work_items
  add constraint work_items_sprint_fkey foreign key (sprint_id, project_id)
  references public.sprints (id, project_id) on delete set null (sprint_id);
create index work_items_sprint_project_idx on public.work_items (sprint_id, project_id);
create index work_items_project_backlog_rank_idx on public.work_items (project_id, backlog_rank) where sprint_id is null and deleted_at is null;

-- =====================================================================================
-- D. Commitments
-- =====================================================================================
create table public.sprint_commitments (
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  sprint_id uuid not null,
  work_item_id uuid not null,
  units_at_start numeric(10,2) not null default 0,
  added_after_start boolean not null default false,
  committed_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (sprint_id, work_item_id),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (sprint_id, project_id) references public.sprints (id, project_id) on delete cascade,
  foreign key (work_item_id, project_id) references public.work_items (id, project_id) on delete cascade
);
comment on table public.sprint_commitments is
  'Scope committed to a sprint at its start, plus items added or removed while active. Written only by start_sprint and the work_items trigger.';
create index sprint_commitments_workspace_idx on public.sprint_commitments (workspace_id, organisation_id);
create index sprint_commitments_organisation_idx on public.sprint_commitments (organisation_id);
create index sprint_commitments_project_idx on public.sprint_commitments (project_id, workspace_id);
create index sprint_commitments_sprint_project_idx on public.sprint_commitments (sprint_id, project_id);
create index sprint_commitments_work_item_project_idx on public.sprint_commitments (work_item_id, project_id);
create trigger sprint_commitments_00_tenant_guard before insert or update on public.sprint_commitments
  for each row execute function private.tenant_guard('sprint_id', 'sprints');
create trigger zz_org_read_only before insert or update or delete on public.sprint_commitments
  for each row execute function private.enforce_org_writable();
alter table public.sprint_commitments enable row level security;
revoke all on public.sprint_commitments from anon, authenticated;
grant select on public.sprint_commitments to authenticated;
create policy sprint_commitments_select on public.sprint_commitments for select to authenticated
  using (private.is_workspace_member(workspace_id));

-- Units of one item in the project's work unit.
create function private.work_item_units(p_unit text, p_points numeric, p_hours numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case p_unit when 'tasks' then 1::numeric
                     when 'effort_hours' then coalesce(p_hours, 0)
                     else coalesce(p_points, 0) end;
$$;
revoke execute on function private.work_item_units(text, numeric, numeric) from public, anon;
grant execute on function private.work_item_units(text, numeric, numeric) to authenticated, service_role;

create function private.project_work_unit(p_project uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.work_unit from public.project_delivery_settings s where s.project_id = p_project), 'points');
$$;
revoke execute on function private.project_work_unit(uuid) from public, anon;
grant execute on function private.project_work_unit(uuid) to authenticated, service_role;

-- Items can't join or leave a closed sprint (close_sprint moves them out before closing).
-- Joining an active sprint records an added-after-start commitment; leaving one stamps removed_at.
create function private.work_items_sprint_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_state public.sprint_state;
  v_new_state public.sprint_state;
  v_unit text;
begin
  if private.in_purge() then return new; end if;  -- GL-11
  if tg_op = 'UPDATE' and new.sprint_id is not distinct from old.sprint_id then return new; end if;

  if tg_op = 'UPDATE' and old.sprint_id is not null then
    select state into v_old_state from public.sprints where id = old.sprint_id;
  end if;
  if new.sprint_id is not null then
    select state into v_new_state from public.sprints where id = new.sprint_id;
  end if;

  if v_old_state = 'closed' or v_new_state = 'closed' then
    raise exception 'Items can''t be moved into or out of a closed sprint.'
      using errcode = 'P0001', hint = 'sprint_closed';
  end if;

  if v_old_state = 'active' then
    update public.sprint_commitments set removed_at = now()
    where sprint_id = old.sprint_id and work_item_id = new.id and removed_at is null;
  end if;
  if v_new_state = 'active' then
    v_unit := private.project_work_unit(new.project_id);
    insert into public.sprint_commitments (project_id, sprint_id, work_item_id, units_at_start, added_after_start)
    values (new.project_id, new.sprint_id, new.id,
            private.work_item_units(v_unit, new.story_points, new.estimated_effort_hours), true)
    on conflict (sprint_id, work_item_id) do update set removed_at = null;
  end if;
  return new;
end;
$$;
revoke execute on function private.work_items_sprint_change() from public, anon;
create trigger work_items_20_sprint_change after insert or update of sprint_id on public.work_items
  for each row execute function private.work_items_sprint_change();

-- The event log gains 'sprint' (otherwise identical to 20261005175109_work_items.sql).
create or replace function private.log_work_item_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into public.work_item_events (work_item_id, project_id, field, old_value, new_value, changed_by)
    values (new.id, new.project_id, 'created', null, new.title, who);
    return new;
  end if;
  insert into public.work_item_events (work_item_id, project_id, field, old_value, new_value, changed_by)
  select new.id, new.project_id, f.field, f.old_value, f.new_value, who
  from (values
    ('status', old.status::text, new.status::text),
    ('estimate', old.story_points::text, new.story_points::text),
    ('bucket', old.bucket_id::text, new.bucket_id::text),
    ('finish_date', old.finish_date::text, new.finish_date::text),
    ('milestone', old.milestone_id::text, new.milestone_id::text),
    ('sprint', old.sprint_id::text, new.sprint_id::text),
    ('deleted', old.deleted_at::text, new.deleted_at::text)
  ) as f(field, old_value, new_value)
  where f.old_value is distinct from f.new_value;
  return new;
end;
$$;

-- =====================================================================================
-- E. Start and close
-- =====================================================================================
create function public.start_sprint(p_sprint uuid)
returns public.sprints
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sprints;
  v_unit text;
begin
  select * into s from public.sprints where id = p_sprint for update;
  if not found or not private.can_edit_project(s.project_id) then
    raise exception 'Sprint not found or you can''t edit it.' using errcode = '42501';
  end if;
  if s.state <> 'planned' then
    raise exception 'Only a planned sprint can be started.' using errcode = 'P0001', hint = 'sprint_state';
  end if;
  if exists (select 1 from public.sprints where project_id = s.project_id and state = 'active') then
    raise exception 'Close the active sprint before starting another.' using errcode = 'P0001', hint = 'sprint_active_exists';
  end if;

  update public.sprints
  set state = 'active', started_at = now(), started_by = auth.uid()
  where id = p_sprint
  returning * into s;

  v_unit := private.project_work_unit(s.project_id);
  insert into public.sprint_commitments (project_id, sprint_id, work_item_id, units_at_start, added_after_start)
  select w.project_id, w.sprint_id, w.id,
         private.work_item_units(v_unit, w.story_points, w.estimated_effort_hours), false
  from public.work_items w
  where w.sprint_id = p_sprint and w.deleted_at is null and w.status <> 'cancelled'
  on conflict (sprint_id, work_item_id) do nothing;

  return s;
end;
$$;
revoke execute on function public.start_sprint(uuid) from public, anon;
grant execute on function public.start_sprint(uuid) to authenticated;

-- p_carry_to: a planned sprint of the same project, or null
-- for the backlog. Unfinished items move there; each move is a 'carry_over' event as well as the
-- 'sprint' event the trigger writes.
create function public.close_sprint(p_sprint uuid, p_carry_to uuid default null)
returns public.sprints
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sprints;
  v_unit text;
  v_target public.sprints;
  v_committed numeric; v_completed numeric; v_added numeric; v_removed numeric;
begin
  select * into s from public.sprints where id = p_sprint for update;
  if not found or not private.can_edit_project(s.project_id) then
    raise exception 'Sprint not found or you can''t edit it.' using errcode = '42501';
  end if;
  if s.state <> 'active' then
    raise exception 'Only the active sprint can be closed.' using errcode = 'P0001', hint = 'sprint_state';
  end if;
  if p_carry_to is not null then
    select * into v_target from public.sprints where id = p_carry_to;
    if not found or v_target.project_id <> s.project_id or v_target.state <> 'planned' then
      raise exception 'Carry unfinished items to a planned sprint of the same project, or to the backlog.'
        using errcode = 'P0001', hint = 'sprint_carry_target';
    end if;
  end if;

  v_unit := private.project_work_unit(s.project_id);

  -- Totals before anything moves.
  select coalesce(sum(c.units_at_start) filter (where not c.added_after_start), 0),
         coalesce(sum(c.units_at_start) filter (where c.added_after_start and c.removed_at is null), 0),
         coalesce(sum(c.units_at_start) filter (where c.removed_at is not null), 0)
    into v_committed, v_added, v_removed
  from public.sprint_commitments c where c.sprint_id = p_sprint;
  select coalesce(sum(private.work_item_units(v_unit, w.story_points, w.estimated_effort_hours)), 0)
    into v_completed
  from public.work_items w
  where w.sprint_id = p_sprint and w.status = 'done' and w.deleted_at is null;

  -- Carry over unfinished items (the sprint is still active, so the trigger allows the move).
  insert into public.work_item_events (work_item_id, project_id, field, old_value, new_value, changed_by)
  select w.id, w.project_id, 'carry_over', p_sprint::text, p_carry_to::text, auth.uid()
  from public.work_items w
  where w.sprint_id = p_sprint and w.status not in ('done', 'cancelled') and w.deleted_at is null;
  update public.work_items set sprint_id = p_carry_to
  where sprint_id = p_sprint and status not in ('done', 'cancelled') and deleted_at is null;

  update public.sprints
  set state = 'closed', closed_at = now(), closed_by = auth.uid(),
      committed_units = v_committed, completed_units = v_completed,
      added_units = v_added, removed_units = v_removed
  where id = p_sprint
  returning * into s;
  return s;
end;
$$;
revoke execute on function public.close_sprint(uuid, uuid) from public, anon;
grant execute on function public.close_sprint(uuid, uuid) to authenticated;

-- =====================================================================================
-- F. Daily snapshots
-- =====================================================================================
create table public.sprint_daily_snapshots (
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  snapshot_date date not null,
  sprint_id uuid,
  work_unit text not null,
  scope_units numeric(12,2) not null,
  done_units numeric(12,2) not null,
  wip_units numeric(12,2) not null,
  todo_units numeric(12,2) not null,
  scope_items integer not null,
  done_items integer not null,
  wip_items integer not null,
  sprint_scope_units numeric(12,2),
  sprint_done_units numeric(12,2),
  captured_at timestamptz not null default now(),
  primary key (project_id, snapshot_date),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (sprint_id, project_id) references public.sprints (id, project_id) on delete set null (sprint_id)
);
comment on table public.sprint_daily_snapshots is
  'One row per project per London day: whole-project scope / done / wip / to do and the active sprint''s scope and done. Written only by private.capture_sprint_snapshots().';
create index sprint_daily_snapshots_workspace_idx on public.sprint_daily_snapshots (workspace_id, organisation_id);
create index sprint_daily_snapshots_organisation_idx on public.sprint_daily_snapshots (organisation_id);
create index sprint_daily_snapshots_project_ws_idx on public.sprint_daily_snapshots (project_id, workspace_id);
create index sprint_daily_snapshots_sprint_project_idx on public.sprint_daily_snapshots (sprint_id, project_id);
create trigger sprint_daily_snapshots_00_tenant_guard before insert or update on public.sprint_daily_snapshots
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger zz_org_read_only before insert or update or delete on public.sprint_daily_snapshots
  for each row execute function private.enforce_org_writable();
alter table public.sprint_daily_snapshots enable row level security;
revoke all on public.sprint_daily_snapshots from anon, authenticated;
grant select on public.sprint_daily_snapshots to authenticated;
create policy sprint_daily_snapshots_select on public.sprint_daily_snapshots for select to authenticated
  using (private.is_workspace_member(workspace_id));

-- Idempotent per day (re-running replaces the day's row). Default day = today in London.
create function private.capture_sprint_snapshots(p_day date default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := coalesce(p_day, (now() at time zone 'Europe/London')::date);
  v_rows integer;
begin
  with projects_in as (
    select p.id as project_id
    from public.projects p
    where p.archived_at is null
      and (exists (select 1 from public.project_delivery_settings s where s.project_id = p.id)
           or exists (select 1 from public.sprints sp where sp.project_id = p.id))
  ), items as (
    select w.project_id, w.sprint_id, w.status, w.status_category,
           private.work_item_units(private.project_work_unit(w.project_id), w.story_points, w.estimated_effort_hours) as u
    from public.work_items w
    join projects_in pi on pi.project_id = w.project_id
    where w.deleted_at is null and w.status <> 'cancelled'
  ), active as (
    select sp.project_id, sp.id as sprint_id from public.sprints sp where sp.state = 'active'
  )
  insert into public.sprint_daily_snapshots as t
    (project_id, snapshot_date, sprint_id, work_unit, scope_units, done_units, wip_units, todo_units,
     scope_items, done_items, wip_items, sprint_scope_units, sprint_done_units)
  select pi.project_id, v_day, a.sprint_id, private.project_work_unit(pi.project_id),
         coalesce(sum(i.u), 0),
         coalesce(sum(i.u) filter (where i.status = 'done'), 0),
         coalesce(sum(i.u) filter (where i.status_category = 'in_progress'), 0),
         coalesce(sum(i.u) filter (where i.status_category = 'todo'), 0),
         count(i.project_id)::int,
         (count(*) filter (where i.status = 'done'))::int,
         (count(*) filter (where i.status_category = 'in_progress'))::int,
         case when a.sprint_id is null then null else coalesce(sum(i.u) filter (where i.sprint_id = a.sprint_id), 0) end,
         case when a.sprint_id is null then null else coalesce(sum(i.u) filter (where i.sprint_id = a.sprint_id and i.status = 'done'), 0) end
  from projects_in pi
  left join items i on i.project_id = pi.project_id
  left join active a on a.project_id = pi.project_id
  group by pi.project_id, a.sprint_id
  on conflict (project_id, snapshot_date) do update set
    sprint_id = excluded.sprint_id, work_unit = excluded.work_unit,
    scope_units = excluded.scope_units, done_units = excluded.done_units,
    wip_units = excluded.wip_units, todo_units = excluded.todo_units,
    scope_items = excluded.scope_items, done_items = excluded.done_items, wip_items = excluded.wip_items,
    sprint_scope_units = excluded.sprint_scope_units, sprint_done_units = excluded.sprint_done_units,
    captured_at = now();
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;
revoke execute on function private.capture_sprint_snapshots(date) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vpmo-capture-sprint-snapshots', '25 2 * * *', 'select private.capture_sprint_snapshots()');
  end if;
end;
$$;

-- =====================================================================================
-- G. Closure days (for the 3.3 forecast)
-- =====================================================================================
create function private.project_closure_days(p_project uuid, p_from date, p_to date)
returns table (day date, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (d.date) d.date, d.name
  from public.projects p
  join public.holiday_dates d on d.organisation_id = p.organisation_id
  where p.id = p_project and d.date between p_from and p_to
  order by d.date, d.name;
$$;
revoke execute on function private.project_closure_days(uuid, date, date) from public, anon, authenticated;
