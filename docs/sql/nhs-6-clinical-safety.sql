-- Copy of supabase/migrations/20261129204000_nhs_6_clinical_safety.sql for review (NHS-6).
-- Apply the migration file, not this copy. Nothing in it is destructive.
-- NHS-6: clinical safety (DCB0129 / DCB0160): per-project settings, hazard log on a clinical risk
-- matrix, versioned safety documents with Clinical Safety Officer (CSO) sign-off, a go-live gate
-- and three report blocks (docs/nhs-module-plan.md § NHS-6, docs/sql/nhs-6-clinical-safety.sql).
-- Written 29/11/2026: tested on the local Postgres only, NOT applied to production. Apply after
-- every earlier NHS migration (the last is 20261123220000_nhs_4c_efficiency_blocks).
--
-- Nothing here is destructive: one system risk matrix row, five new tables, two views, new
-- functions and triggers. Two functions are replaced with their previous body plus one change:
--   private.locked_gate_types (adds 'clinical_safety') and private.partner_unsafe_blocks (adds
--   the three clinical safety blocks). private.seed_module_defaults is NOT replaced: switching the
--   module on seeds through a trigger on organisations, as NHS-5 does.
--
-- Design
-- - Module clinical_safety. Reads: workspace members, module on or off. Writes: project editors
--   (contributor and above), module on. With the module off the gate is off too.
-- - project_clinical_safety: one row per project that clinical safety applies to (standard
--   DCB0129 / DCB0160 / both, the assigned CSO, the acceptable residual rating, the go-live
--   milestone, gate on / off). Project editors create it and can tighten it; loosening it
--   (applies off, gate off, a higher acceptable rating, changing the CSO or the go-live
--   milestone once set) needs the workspace PMO / admin or the assigned CSO, so the gate can't be
--   switched off by the people it blocks.
-- - Clinical risk matrix: a system risk_matrices row 'dcb_clinical' (severity × likelihood →
--   clinical risk rating 1–5 by lookup, five acceptability bands). An organisation can point
--   settings.clinicalSafety.matrixKey at its own matrix (Settings › Modules). Each hazard keeps the
--   matrix it was created on, so changing the organisation's matrix never re-rates a hazard.
-- - hazards (ref HAZ-n per project), hazard_controls (additional controls with owner, status,
--   evidence) and hazard_history (insert-only, written by trigger: every change to a hazard or
--   its controls, with old and new values).
-- - clinical_safety_documents: Clinical Risk Management Plan (crmp), Clinical Safety Case Report
--   (safety_case) and Hazard Log issue (hazard_log), versioned per project and kind. A version is
--   a draft until submitted; submitting freezes a copy of the hazard log on it and opens an
--   approval gate (gate_type and entity_type 'clinical_safety') with one step for the
--   clinical_safety_officer governance role. When a project has an assigned CSO only they (or a
--   deputy CSO) can decide it. Approving supersedes the kind's earlier approved version. Gates of
--   this type can't be changed by client writes (private.locked_gate_types).
-- - Go-live gate: a project where clinical safety applies (gate on, module on, not sample) can't
--   (a) record an actual date on its go-live milestone or (b) move into or past the lifecycle
--   phase in settings.clinicalSafety.gate.phaseId, unless its current Clinical Safety Case Report
--   is approved and no open or mitigated hazard's residual rating (initial when no residual) is
--   above the acceptable rating. Only future transitions are blocked (NHS-0 rule 3);
--   clinical_safety_gaps lists projects already past the gate that aren't ready.

-- ---------------------------------------------------------------------------------------------
-- 1. Clinical risk matrix (system default; editable copies per organisation)
-- ---------------------------------------------------------------------------------------------

-- Rating lookup by likelihood (rows, Very low → Very high) and severity (columns, Minor →
-- Catastrophic), from the conventional DCB0129 / DCB0160 matrix. Please validate against the
-- current NHS England specifications before release (seeded as an editable default).
insert into public.risk_matrices (organisation_id, key, name, likelihood_levels, consequence_levels,
                                  score_method, score_lookup, bands, is_default)
values (null, 'dcb_clinical', 'Clinical risk (DCB0129 / DCB0160)',
  '[{"value":1,"label":"Very low"},{"value":2,"label":"Low"},{"value":3,"label":"Medium"},{"value":4,"label":"High"},{"value":5,"label":"Very high"}]',
  '[{"value":1,"label":"Minor"},{"value":2,"label":"Significant"},{"value":3,"label":"Considerable"},{"value":4,"label":"Major"},{"value":5,"label":"Catastrophic"}]',
  'lookup',
  '[[1,1,2,2,3],[1,2,2,3,4],[2,2,3,3,4],[2,3,3,4,5],[3,4,4,5,5]]',
  '[{"min":1,"max":1,"key":"acceptable","label":"1 Acceptable","colour":"#2e7d52"},
    {"min":2,"max":2,"key":"acceptable_alarp","label":"2 Acceptable where further reduction isn''t practicable","colour":"#65a30d"},
    {"min":3,"max":3,"key":"undesirable","label":"3 Undesirable: accept only with CSO and stakeholder agreement","colour":"#ca8a04"},
    {"min":4,"max":4,"key":"unacceptable","label":"4 Unacceptable","colour":"#c2410c"},
    {"min":5,"max":5,"key":"intolerable","label":"5 Unacceptable: stop","colour":"#b3261e"}]',
  false)
on conflict do nothing;

-- The matrix a new hazard uses: the organisation's own row with the configured key, else the
-- system row with that key, else the system clinical matrix.
create function private.clinical_safety_matrix_id(p_org uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id
  from public.risk_matrices m
  cross join (select coalesce(nullif(o.settings -> 'clinicalSafety' ->> 'matrixKey', ''), 'dcb_clinical') as k
              from public.organisations o where o.id = p_org) s
  where m.key in (s.k, 'dcb_clinical') and (m.organisation_id = p_org or m.organisation_id is null)
  order by (m.key = s.k) desc, m.organisation_id nulls last
  limit 1;
$$;
revoke execute on function private.clinical_safety_matrix_id(uuid) from public, anon;
grant execute on function private.clinical_safety_matrix_id(uuid) to authenticated, service_role;

-- Column default for hazards.risk_matrix_id (the system clinical matrix); the insert trigger
-- replaces it with the organisation's clinical matrix for every client insert.
create function private.clinical_safety_system_matrix_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$ select m.id from public.risk_matrices m where m.key = 'dcb_clinical' and m.organisation_id is null; $$;
revoke execute on function private.clinical_safety_system_matrix_id() from public, anon;
grant execute on function private.clinical_safety_system_matrix_id() to authenticated, service_role;

create function private.risk_matrix_json(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$ select to_jsonb(m) from public.risk_matrices m where m.id = p_id; $$;
revoke execute on function private.risk_matrix_json(uuid) from public, anon;
grant execute on function private.risk_matrix_json(uuid) to authenticated, service_role;

-- The organisation's acceptable residual rating for new projects (default 3: ratings 4 and 5
-- block go-live). Please validate.
create function private.clinical_safety_default_acceptable(p_org uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select case when (o.settings -> 'clinicalSafety' ->> 'acceptableRating') ~ '^[1-5]$'
                               then (o.settings -> 'clinicalSafety' ->> 'acceptableRating')::integer end
                   from public.organisations o where o.id = p_org), 3);
$$;
revoke execute on function private.clinical_safety_default_acceptable(uuid) from public, anon;
grant execute on function private.clinical_safety_default_acceptable(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------------------------

create table public.project_clinical_safety (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  applies boolean not null default true,
  standard text not null default 'dcb0160' check (standard in ('dcb0129', 'dcb0160', 'both')),
  cso_profile_id uuid,
  -- 0 on insert means "the organisation's default" (filled by trigger).
  acceptable_rating integer not null default 0 check (acceptable_rating between 1 and 5),
  gate_enabled boolean not null default true,
  go_live_milestone_id uuid,
  notes text check (notes is null or length(notes) <= 4000),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  unique (project_id),
  unique (id, workspace_id),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (organisation_id, cso_profile_id) references public.organisation_members (organisation_id, profile_id)
    on delete set null (cso_profile_id),
  foreign key (go_live_milestone_id, project_id) references public.milestones (id, project_id)
    on delete set null (go_live_milestone_id)
);
create index project_clinical_safety_ws_idx on public.project_clinical_safety (workspace_id, organisation_id);
create index project_clinical_safety_cso_idx on public.project_clinical_safety (organisation_id, cso_profile_id);
create index project_clinical_safety_milestone_idx on public.project_clinical_safety (go_live_milestone_id, project_id);
create index project_clinical_safety_created_by_idx on public.project_clinical_safety (created_by);
comment on table public.project_clinical_safety is
  'NHS-6: clinical safety settings of a project (DCB0129 / DCB0160, CSO, acceptable rating, go-live gate).';

create table public.hazards (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  ref text not null,
  title text not null check (length(btrim(title)) between 1 and 300),
  description text check (description is null or length(description) <= 8000),
  causes text check (causes is null or length(causes) <= 8000),
  effect text check (effect is null or length(effect) <= 8000),
  potential_harm text check (potential_harm is null or length(potential_harm) <= 8000),
  existing_controls text check (existing_controls is null or length(existing_controls) <= 8000),
  risk_matrix_id uuid not null default private.clinical_safety_system_matrix_id() references public.risk_matrices (id),
  initial_severity integer not null check (initial_severity between 1 and 9),
  initial_likelihood integer not null check (initial_likelihood between 1 and 9),
  initial_rating integer not null default 0,
  residual_severity integer check (residual_severity between 1 and 9),
  residual_likelihood integer check (residual_likelihood between 1 and 9),
  residual_rating integer,
  status text not null default 'open' check (status in ('open', 'mitigated', 'transferred', 'closed')),
  status_reason text check (status_reason is null or length(status_reason) <= 2000),
  owner_id uuid,
  source text not null default 'internal' check (source in ('internal', 'supplier')),
  supplier_ref text check (supplier_ref is null or length(supplier_ref) <= 200),
  raised_on date not null default current_date,
  reviewed_on date,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  unique (project_id, ref),
  unique (id, workspace_id),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (owner_id, organisation_id) references public.resources (id, organisation_id) on delete set null (owner_id),
  check ((residual_severity is null) = (residual_likelihood is null)),
  check (status not in ('transferred', 'closed') or coalesce(btrim(status_reason), '') <> '')
);
create index hazards_ws_idx on public.hazards (workspace_id, organisation_id);
create index hazards_project_idx on public.hazards (project_id, workspace_id);
create index hazards_matrix_idx on public.hazards (risk_matrix_id);
create index hazards_owner_idx on public.hazards (owner_id, organisation_id);
create index hazards_created_by_idx on public.hazards (created_by);
comment on table public.hazards is
  'NHS-6: clinical safety hazard log. Do not enter patient-identifiable information.';

create table public.hazard_controls (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  hazard_id uuid not null,
  description text not null check (length(btrim(description)) between 1 and 4000),
  owner_id uuid,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'implemented', 'verified', 'not_implemented')),
  evidence text check (evidence is null or length(evidence) <= 4000),
  due_date date,
  sort_order integer not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (hazard_id, workspace_id) references public.hazards (id, workspace_id) on delete cascade,
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (owner_id, organisation_id) references public.resources (id, organisation_id) on delete set null (owner_id)
);
create index hazard_controls_hazard_idx on public.hazard_controls (hazard_id, workspace_id);
create index hazard_controls_ws_idx on public.hazard_controls (workspace_id, organisation_id);
create index hazard_controls_project_idx on public.hazard_controls (project_id, workspace_id);
create index hazard_controls_owner_idx on public.hazard_controls (owner_id, organisation_id);
create index hazard_controls_created_by_idx on public.hazard_controls (created_by);
comment on table public.hazard_controls is
  'NHS-6: additional controls on a hazard (owner, status, evidence). Do not enter patient-identifiable information.';

create table public.hazard_history (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  hazard_id uuid not null,
  action text not null check (action in ('created', 'updated', 'control_added', 'control_updated', 'control_removed')),
  changes jsonb not null default '{}' check (jsonb_typeof(changes) = 'object'),
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now(),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (hazard_id, workspace_id) references public.hazards (id, workspace_id) on delete cascade,
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade
);
create index hazard_history_hazard_idx on public.hazard_history (hazard_id, workspace_id);
create index hazard_history_ws_idx on public.hazard_history (workspace_id, organisation_id);
create index hazard_history_project_idx on public.hazard_history (project_id, workspace_id);
create index hazard_history_changed_by_idx on public.hazard_history (changed_by);
comment on table public.hazard_history is
  'NHS-6: every change to a hazard and its controls (old and new values). Written only by trigger.';

create table public.clinical_safety_documents (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  workspace_id uuid not null,
  project_id uuid not null,
  kind text not null check (kind in ('crmp', 'safety_case', 'hazard_log')),
  version integer not null default 0,
  title text not null default '' check (length(title) <= 300),
  summary text check (summary is null or length(summary) <= 20000),
  document_id uuid references public.documents (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'rejected', 'superseded')),
  gate_id uuid,
  hazard_snapshot jsonb check (hazard_snapshot is null or jsonb_typeof(hazard_snapshot) = 'array'),
  submitted_at timestamptz,
  submitted_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  superseded_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  unique (project_id, kind, version),
  unique (id, workspace_id),
  unique (id, organisation_id),
  foreign key (workspace_id, organisation_id) references public.workspaces (id, organisation_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id) on delete cascade,
  foreign key (gate_id, organisation_id) references public.approval_gates (id, organisation_id) on delete set null (gate_id)
);
-- One open version (draft, awaiting sign-off or rejected) per project and kind.
create unique index clinical_safety_documents_one_open on public.clinical_safety_documents (project_id, kind)
  where status in ('draft', 'in_review', 'rejected');
create index clinical_safety_documents_ws_idx on public.clinical_safety_documents (workspace_id, organisation_id);
create index clinical_safety_documents_gate_idx on public.clinical_safety_documents (gate_id, organisation_id);
create index clinical_safety_documents_document_idx on public.clinical_safety_documents (document_id);
create index clinical_safety_documents_submitted_by_idx on public.clinical_safety_documents (submitted_by);
create index clinical_safety_documents_created_by_idx on public.clinical_safety_documents (created_by);
comment on table public.clinical_safety_documents is
  'NHS-6: versioned clinical safety documents (CRMP, safety case report, hazard log issue) with CSO sign-off.';

-- ---------------------------------------------------------------------------------------------
-- 3. Triggers
-- ---------------------------------------------------------------------------------------------

-- project_clinical_safety: default acceptable rating from the organisation; the CSO must hold the
-- clinical_safety_officer role; the go-live milestone must belong to the project (FK); client
-- writes that loosen the gate need workspace PMO / admin or the assigned CSO.
create function private.project_clinical_safety_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_privileged boolean;
begin
  if tg_op = 'INSERT' and coalesce(new.acceptable_rating, 0) = 0 then
    new.acceptable_rating := private.clinical_safety_default_acceptable(new.organisation_id);
  end if;
  if new.cso_profile_id is not null
     and (tg_op = 'INSERT' or new.cso_profile_id is distinct from old.cso_profile_id)
     and not private.holds_governance_role(new.organisation_id, 'clinical_safety_officer', new.cso_profile_id) then
    raise exception 'The Clinical Safety Officer must hold that governance role. An admin or PMO can assign it in Settings › Governance roles.'
      using errcode = '22023', hint = 'governance_role_unassigned';
  end if;
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.is_sample then
      raise exception 'Sample records are created only by the sample data.' using errcode = '42501';
    end if;
    if (not new.gate_enabled or new.acceptable_rating > private.clinical_safety_default_acceptable(new.organisation_id))
       and not (new.workspace_id = any (private.my_workspace_ids('pmo'))) then
      raise exception 'Only the workspace PMO, an admin or the project''s Clinical Safety Officer can relax clinical safety settings.'
        using errcode = '42501', hint = 'clinical_safety_privileged';
    end if;
    return new;
  end if;
  if new.project_id <> old.project_id or new.is_sample <> old.is_sample then
    raise exception 'That can''t be changed.' using errcode = '42501';
  end if;
  v_privileged := new.workspace_id = any (private.my_workspace_ids('pmo'))
                  or (old.cso_profile_id is not null and old.cso_profile_id = (select auth.uid()));
  if not v_privileged and (
       (old.applies and not new.applies)
    or (old.gate_enabled and not new.gate_enabled)
    or new.acceptable_rating > old.acceptable_rating
    or (old.cso_profile_id is not null and new.cso_profile_id is distinct from old.cso_profile_id)
    or (old.go_live_milestone_id is not null and new.go_live_milestone_id is distinct from old.go_live_milestone_id)) then
    raise exception 'Only the workspace PMO, an admin or the project''s Clinical Safety Officer can relax clinical safety settings.'
      using errcode = '42501', hint = 'clinical_safety_privileged';
  end if;
  return new;
end;
$$;
revoke execute on function private.project_clinical_safety_guard() from public, anon, authenticated;

create trigger project_clinical_safety_00_tenant_guard before insert or update on public.project_clinical_safety
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger project_clinical_safety_03_guard before insert or update on public.project_clinical_safety
  for each row execute function private.project_clinical_safety_guard();
create trigger project_clinical_safety_updated_at before update on public.project_clinical_safety
  for each row execute function private.set_updated_at();
create trigger project_clinical_safety_audit after insert or update or delete on public.project_clinical_safety
  for each row execute function private.audit_row_change();
create trigger zz_org_read_only before insert or update or delete on public.project_clinical_safety
  for each row execute function private.enforce_org_writable();

-- hazards: the matrix is fixed on insert (the organisation's clinical matrix); ratings follow the
-- hazard's own matrix; levels must be on that matrix; no archived projects; samples only from
-- the sample data.
create function private.hazards_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  m jsonb;
  n_l integer;
  n_c integer;
begin
  if tg_op = 'INSERT' then
    -- Clients never choose the matrix: always the organisation's clinical matrix.
    if new.risk_matrix_id is null or current_user = 'authenticated' then
      new.risk_matrix_id := private.clinical_safety_matrix_id(new.organisation_id);
    end if;
    if current_user = 'authenticated' then
      if new.is_sample then
        raise exception 'Sample records are created only by the sample data.' using errcode = '42501';
      end if;
      if exists (select 1 from public.projects p where p.id = new.project_id and p.archived_at is not null) then
        raise exception 'That project is archived.' using errcode = '22023';
      end if;
    end if;
  elsif current_user = 'authenticated' and (new.risk_matrix_id <> old.risk_matrix_id or new.ref <> old.ref
         or new.project_id <> old.project_id or new.is_sample <> old.is_sample) then
    raise exception 'That can''t be changed.' using errcode = '42501';
  end if;
  m := private.risk_matrix_json(new.risk_matrix_id);
  if m is null then
    raise exception 'No clinical risk matrix is available.' using errcode = '22023';
  end if;
  n_l := jsonb_array_length(m -> 'likelihood_levels');
  n_c := jsonb_array_length(m -> 'consequence_levels');
  if new.initial_likelihood > n_l or new.initial_severity > n_c
     or coalesce(new.residual_likelihood, 1) > n_l or coalesce(new.residual_severity, 1) > n_c then
    raise exception 'Choose a severity and likelihood on the clinical risk matrix.' using errcode = '22023';
  end if;
  new.initial_rating := private.matrix_score(m, new.initial_likelihood, new.initial_severity);
  new.residual_rating := private.matrix_score(m, new.residual_likelihood, new.residual_severity);
  return new;
end;
$$;
revoke execute on function private.hazards_rate() from public, anon, authenticated;

-- Hazard history: what changed (old and new values), ignoring bookkeeping columns.
create function private.hazards_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  v_new jsonb := to_jsonb(new);
  v_changes jsonb;
begin
  if private.in_purge() then return null; end if;
  select coalesce(jsonb_object_agg(k, jsonb_build_object('from', v_old -> k, 'to', v_new -> k)), '{}'::jsonb)
    into v_changes
  from jsonb_object_keys(v_new) k
  where k not in ('updated_at', 'created_at', 'created_by', 'id', 'organisation_id', 'workspace_id', 'project_id', 'is_sample')
    and (tg_op = 'INSERT' or (v_old -> k) is distinct from (v_new -> k));
  if tg_op = 'UPDATE' and v_changes = '{}'::jsonb then
    return null;
  end if;
  insert into public.hazard_history (organisation_id, workspace_id, project_id, hazard_id, action, changes, changed_by)
  values (new.organisation_id, new.workspace_id, new.project_id, new.id,
          case tg_op when 'INSERT' then 'created' else 'updated' end, v_changes, (select auth.uid()));
  return null;
end;
$$;
revoke execute on function private.hazards_history() from public, anon, authenticated;

create trigger hazards_00_tenant_guard before insert or update on public.hazards
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger hazards_ref before insert on public.hazards
  for each row execute function private.assign_ref('HAZ', 'project');
create trigger hazards_10_rate before insert or update on public.hazards
  for each row execute function private.hazards_rate();
create trigger hazards_updated_at before update on public.hazards
  for each row execute function private.set_updated_at();
create trigger hazards_audit after insert or update or delete on public.hazards
  for each row execute function private.audit_row_change();
create trigger hazards_history after insert or update on public.hazards
  for each row execute function private.hazards_history();
create trigger zz_org_read_only before insert or update or delete on public.hazards
  for each row execute function private.enforce_org_writable();

-- hazard_controls: samples only from the sample data; history rows for each change.
create function private.hazard_controls_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.is_sample
     and (tg_op = 'INSERT' or not old.is_sample) then
    raise exception 'Sample records are created only by the sample data.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.hazard_id <> old.hazard_id then
    raise exception 'A control can''t move to another hazard.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function private.hazard_controls_guard() from public, anon, authenticated;

create function private.hazard_controls_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.hazard_controls := coalesce(new, old);
  v_changes jsonb;
begin
  if private.in_purge() then return null; end if;
  if tg_op = 'DELETE' and not exists (select 1 from public.hazards h where h.id = old.hazard_id) then
    return null;
  end if;
  v_changes := case tg_op
    when 'INSERT' then jsonb_build_object('control', jsonb_build_object('id', new.id, 'description', new.description,
                                          'status', new.status, 'owner_id', new.owner_id, 'due_date', new.due_date))
    when 'DELETE' then jsonb_build_object('control', jsonb_build_object('id', old.id, 'description', old.description,
                                          'status', old.status))
    else (select coalesce(jsonb_object_agg(k, jsonb_build_object('from', to_jsonb(old) -> k, 'to', to_jsonb(new) -> k)), '{}'::jsonb)
                   || jsonb_build_object('control_id', new.id)
          from jsonb_object_keys(to_jsonb(new)) k
          where k in ('description', 'owner_id', 'status', 'evidence', 'due_date')
            and (to_jsonb(old) -> k) is distinct from (to_jsonb(new) -> k)) end;
  if tg_op = 'UPDATE' and v_changes - 'control_id' = '{}'::jsonb then
    return null;
  end if;
  insert into public.hazard_history (organisation_id, workspace_id, project_id, hazard_id, action, changes, changed_by)
  values (r.organisation_id, r.workspace_id, r.project_id, r.hazard_id,
          case tg_op when 'INSERT' then 'control_added' when 'DELETE' then 'control_removed' else 'control_updated' end,
          v_changes, (select auth.uid()));
  return null;
end;
$$;
revoke execute on function private.hazard_controls_history() from public, anon, authenticated;

create trigger hazard_controls_00_tenant_guard before insert or update on public.hazard_controls
  for each row execute function private.tenant_guard('hazard_id', 'hazards');
create trigger hazard_controls_03_guard before insert or update on public.hazard_controls
  for each row execute function private.hazard_controls_guard();
create trigger hazard_controls_updated_at before update on public.hazard_controls
  for each row execute function private.set_updated_at();
create trigger hazard_controls_audit after insert or update or delete on public.hazard_controls
  for each row execute function private.audit_row_change();
create trigger hazard_controls_history after insert or update or delete on public.hazard_controls
  for each row execute function private.hazard_controls_history();
create trigger zz_org_read_only before insert or update or delete on public.hazard_controls
  for each row execute function private.enforce_org_writable();

create trigger hazard_history_00_tenant_guard before insert on public.hazard_history
  for each row execute function private.tenant_guard('hazard_id', 'hazards');
create trigger zz_org_read_only before insert or update or delete on public.hazard_history
  for each row execute function private.enforce_org_writable();

-- clinical_safety_documents: version numbers per project and kind, a default title, and client
-- writes limited to drafts (title, summary, attached document). Status, gate and snapshot change
-- only through the RPCs (owner).
create function private.clinical_safety_kind_label(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_kind when 'crmp' then 'Clinical Risk Management Plan'
                     when 'safety_case' then 'Clinical Safety Case Report'
                     when 'hazard_log' then 'Hazard Log' else p_kind end;
$$;
revoke execute on function private.clinical_safety_kind_label(text) from public, anon;
grant execute on function private.clinical_safety_kind_label(text) to authenticated, service_role;

create function private.clinical_safety_documents_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if current_user = 'authenticated' then
      if new.status <> 'draft' or new.gate_id is not null or new.hazard_snapshot is not null
         or new.submitted_at is not null or new.decided_at is not null or new.is_sample then
        raise exception 'A new version starts as a draft.' using errcode = '42501';
      end if;
      if exists (select 1 from public.projects p where p.id = new.project_id and p.archived_at is not null) then
        raise exception 'That project is archived.' using errcode = '22023';
      end if;
    end if;
    new.version := coalesce((select max(d.version) from public.clinical_safety_documents d
                             where d.project_id = new.project_id and d.kind = new.kind), 0) + 1;
    if coalesce(btrim(new.title), '') = '' then
      new.title := private.clinical_safety_kind_label(new.kind) || ' v' || new.version;
    end if;
  elsif current_user = 'authenticated' then
    if new.status <> old.status or new.gate_id is distinct from old.gate_id or new.version <> old.version
       or new.kind <> old.kind or new.project_id <> old.project_id
       or new.hazard_snapshot is distinct from old.hazard_snapshot or new.submitted_at is distinct from old.submitted_at
       or new.submitted_by is distinct from old.submitted_by or new.decided_at is distinct from old.decided_at
       or new.superseded_at is distinct from old.superseded_at or new.is_sample <> old.is_sample then
      raise exception 'Submit or decide the document to change its status.' using errcode = '42501';
    end if;
    if old.status not in ('draft', 'rejected') then
      raise exception 'This version is awaiting sign-off or signed off. Start a new version to change it.'
        using errcode = '42501', hint = 'clinical_safety_locked';
    end if;
  end if;
  if new.document_id is not null and (tg_op = 'INSERT' or new.document_id is distinct from old.document_id)
     and not exists (select 1 from public.documents x where x.id = new.document_id and x.project_id = new.project_id) then
    raise exception 'Attach a document from this project.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function private.clinical_safety_documents_guard() from public, anon, authenticated;

create trigger clinical_safety_documents_00_tenant_guard before insert or update on public.clinical_safety_documents
  for each row execute function private.tenant_guard('project_id', 'projects');
create trigger clinical_safety_documents_03_guard before insert or update on public.clinical_safety_documents
  for each row execute function private.clinical_safety_documents_guard();
create trigger clinical_safety_documents_updated_at before update on public.clinical_safety_documents
  for each row execute function private.set_updated_at();
create trigger clinical_safety_documents_audit after insert or update or delete on public.clinical_safety_documents
  for each row execute function private.audit_row_change();
create trigger zz_org_read_only before insert or update or delete on public.clinical_safety_documents
  for each row execute function private.enforce_org_writable();

-- ---------------------------------------------------------------------------------------------
-- 4. RLS. Reads: workspace members, module on or off. Writes: project editors, module on.
--    History: read only. Documents: drafts never submitted can be deleted by project editors.
-- ---------------------------------------------------------------------------------------------

alter table public.project_clinical_safety enable row level security;
alter table public.hazards enable row level security;
alter table public.hazard_controls enable row level security;
alter table public.hazard_history enable row level security;
alter table public.clinical_safety_documents enable row level security;
revoke all on public.project_clinical_safety, public.hazards, public.hazard_controls, public.hazard_history,
  public.clinical_safety_documents from anon, authenticated;
grant select, insert, update on public.project_clinical_safety, public.hazards to authenticated;
grant select, insert, update, delete on public.hazard_controls, public.clinical_safety_documents to authenticated;
grant select on public.hazard_history to authenticated;

create policy project_clinical_safety_select on public.project_clinical_safety for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));
create policy project_clinical_safety_insert on public.project_clinical_safety for insert to authenticated
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));
create policy project_clinical_safety_update on public.project_clinical_safety for update to authenticated
  using (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]))
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));

create policy hazards_select on public.hazards for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));
create policy hazards_insert on public.hazards for insert to authenticated
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));
create policy hazards_update on public.hazards for update to authenticated
  using (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]))
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));

create policy hazard_controls_select on public.hazard_controls for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));
create policy hazard_controls_insert on public.hazard_controls for insert to authenticated
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));
create policy hazard_controls_update on public.hazard_controls for update to authenticated
  using (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]))
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));
create policy hazard_controls_delete on public.hazard_controls for delete to authenticated
  using (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));

create policy hazard_history_select on public.hazard_history for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));

create policy clinical_safety_documents_select on public.clinical_safety_documents for select to authenticated
  using (workspace_id = any ((select private.my_workspace_ids())::uuid[]));
create policy clinical_safety_documents_insert on public.clinical_safety_documents for insert to authenticated
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));
create policy clinical_safety_documents_update on public.clinical_safety_documents for update to authenticated
  using (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]))
  with check (private.module_enabled(organisation_id, 'clinical_safety')
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));
create policy clinical_safety_documents_delete on public.clinical_safety_documents for delete to authenticated
  using (private.module_enabled(organisation_id, 'clinical_safety') and status = 'draft' and gate_id is null
    and project_id = any ((select private.my_editable_project_ids())::uuid[]));

-- ---------------------------------------------------------------------------------------------
-- 5. Sign-off gates are managed by their document (previous list plus 'clinical_safety'), and the
--    document follows its gate.
-- ---------------------------------------------------------------------------------------------

create or replace function private.locked_gate_types()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['impact_assessment', 'clinical_safety'];
$$;

create function private.clinical_safety_follow_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.clinical_safety_documents;
begin
  update public.clinical_safety_documents x
     set status = case new.status when 'approved' then 'approved' else 'rejected' end, decided_at = now()
   where x.gate_id = new.id and x.status = 'in_review' and new.status in ('approved', 'rejected')
  returning * into d;
  if d.id is not null and d.status = 'approved' then
    update public.clinical_safety_documents x set status = 'superseded', superseded_at = now()
     where x.project_id = d.project_id and x.kind = d.kind and x.status = 'approved' and x.id <> d.id;
  end if;
  return null;
end;
$$;
revoke execute on function private.clinical_safety_follow_gate() from public, anon, authenticated;

create trigger approval_gates_41_clinical_safety after update of status on public.approval_gates
  for each row when (new.gate_type = 'clinical_safety' and new.status is distinct from old.status)
  execute function private.clinical_safety_follow_gate();

-- ---------------------------------------------------------------------------------------------
-- 6. Readiness and RPCs
-- ---------------------------------------------------------------------------------------------

-- Why a project isn't ready for go-live (empty when ready), as the caller sees it. Labels are
-- shown to people as they are.
create function private.clinical_safety_blockers(p_project uuid)
returns text[]
language sql
stable
set search_path = ''
as $$
  with s as (select * from public.project_clinical_safety where project_id = p_project),
  over as (
    select count(*) as n, max(coalesce(h.residual_rating, h.initial_rating)) as worst
    from public.hazards h, s
    where h.project_id = p_project and h.status in ('open', 'mitigated')
      and coalesce(h.residual_rating, h.initial_rating) > s.acceptable_rating
  )
  select array_remove(array[
    case when not exists (select 1 from public.clinical_safety_documents d
                          where d.project_id = p_project and d.kind = 'safety_case' and d.status = 'approved')
         then 'The Clinical Safety Case Report has no approved version.' end,
    (select case when over.n > 0 then over.n || ' open hazard' || case when over.n = 1 then '' else 's' end
                 || ' above the acceptable rating (' || s.acceptable_rating || '); worst ' || over.worst || '.' end
       from over, s)
  ], null);
$$;
revoke execute on function private.clinical_safety_blockers(uuid) from public, anon;
grant execute on function private.clinical_safety_blockers(uuid) to authenticated, service_role;

-- True when the gate applies to the project: module on, clinical safety applies, gate on, not
-- sample.
create function private.clinical_safety_gated(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.project_clinical_safety s
                 join public.projects p on p.id = s.project_id
                 where s.project_id = p_project and s.applies and s.gate_enabled and not p.is_sample
                   and private.module_enabled(s.organisation_id, 'clinical_safety'));
$$;
revoke execute on function private.clinical_safety_gated(uuid) from public, anon;
grant execute on function private.clinical_safety_gated(uuid) to authenticated, service_role;

create function private.assert_clinical_safety_ready(p_project uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_blockers text[];
begin
  if not private.clinical_safety_gated(p_project) then
    return;
  end if;
  v_blockers := private.clinical_safety_blockers(p_project);
  if cardinality(v_blockers) > 0 then
    raise exception 'Clinical safety sign-off is needed before go-live: %', array_to_string(v_blockers, ' ')
      using errcode = 'P0001', hint = 'clinical_safety_required';
  end if;
end;
$$;
revoke execute on function private.assert_clinical_safety_ready(uuid) from public, anon;
grant execute on function private.assert_clinical_safety_ready(uuid) to authenticated, service_role;

-- The gate phase's position, or null when the phase gate is off (no phase, or the module off).
create function private.clinical_safety_gate_order(p_org uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select l.sort_order
  from public.organisations o
  join public.lifecycle_phases l on l.organisation_id = o.id
   and l.id = nullif(o.settings -> 'clinicalSafety' -> 'gate' ->> 'phaseId', '')::uuid
  where o.id = p_org and o.settings -> 'modules' -> 'clinical_safety' = 'true'::jsonb;
$$;
revoke execute on function private.clinical_safety_gate_order(uuid) from public, anon;
grant execute on function private.clinical_safety_gate_order(uuid) to authenticated, service_role;

-- Gate (a): a project moving into or past the gate phase.
create function private.projects_clinical_safety_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gate integer;
  v_new integer;
  v_old integer;
begin
  if new.phase_id is null or new.is_sample or private.in_purge() then
    return new;
  end if;
  v_gate := private.clinical_safety_gate_order(new.organisation_id);
  if v_gate is null then
    return new;
  end if;
  select l.sort_order into v_new from public.lifecycle_phases l where l.id = new.phase_id;
  if old.phase_id is not null then
    select l.sort_order into v_old from public.lifecycle_phases l where l.id = old.phase_id;
  end if;
  if v_new >= v_gate and (v_old is null or v_old < v_gate) then
    perform private.assert_clinical_safety_ready(new.id);
  end if;
  return new;
end;
$$;
revoke execute on function private.projects_clinical_safety_gate() from public, anon, authenticated;

create trigger projects_42_clinical_safety_gate before update of phase_id on public.projects
  for each row when (old.phase_id is distinct from new.phase_id)
  execute function private.projects_clinical_safety_gate();

-- Gate (b): recording an actual date on the project's go-live milestone.
create function private.milestones_clinical_safety_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.in_purge() then
    return new;
  end if;
  if exists (select 1 from public.project_clinical_safety s
             where s.project_id = new.project_id and s.go_live_milestone_id = new.id) then
    perform private.assert_clinical_safety_ready(new.project_id);
  end if;
  return new;
end;
$$;
revoke execute on function private.milestones_clinical_safety_gate() from public, anon, authenticated;

create trigger milestones_42_clinical_safety_gate before update of actual_date on public.milestones
  for each row when (old.actual_date is null and new.actual_date is not null)
  execute function private.milestones_clinical_safety_gate();

-- A project's readiness, for the project page: whether the gate applies, whether it's ready and
-- why not. Runs as the caller (members of the project's workspace).
create function public.clinical_safety_readiness(p_project uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'applies', s.applies,
    'gated', private.clinical_safety_gated(s.project_id),
    'blockers', to_jsonb(private.clinical_safety_blockers(s.project_id)),
    'ready', cardinality(private.clinical_safety_blockers(s.project_id)) = 0,
    'gate_phase_id', (select o.settings -> 'clinicalSafety' -> 'gate' ->> 'phaseId'
                      from public.organisations o where o.id = s.organisation_id))
  from public.project_clinical_safety s
  where s.project_id = p_project;
$$;
revoke execute on function public.clinical_safety_readiness(uuid) from public, anon;
grant execute on function public.clinical_safety_readiness(uuid) to authenticated;

-- Projects where clinical safety applies that are past the gate (phase, or go-live milestone done)
-- but not ready, for the PMO's list. Runs as the caller, so RLS limits it to their workspaces.
create function public.clinical_safety_gaps(p_org uuid)
returns table (project_id uuid, code text, name text, phase_name text, go_live_done boolean, blockers text[])
language sql
stable
set search_path = ''
as $$
  select p.id, p.code, p.name, l.name,
    coalesce((select m.actual_date is not null from public.milestones m where m.id = s.go_live_milestone_id), false),
    private.clinical_safety_blockers(p.id)
  from public.project_clinical_safety s
  join public.projects p on p.id = s.project_id
  left join public.lifecycle_phases l on l.id = p.phase_id
  where s.organisation_id = p_org and s.applies and p.archived_at is null and not p.is_sample
    and private.module_enabled(p_org, 'clinical_safety')
    and (coalesce(l.sort_order >= private.clinical_safety_gate_order(p_org), false)
         or exists (select 1 from public.milestones m where m.id = s.go_live_milestone_id and m.actual_date is not null))
    and cardinality(private.clinical_safety_blockers(p.id)) > 0
  order by p.code;
$$;
revoke execute on function public.clinical_safety_gaps(uuid) from public, anon;
grant execute on function public.clinical_safety_gaps(uuid) to authenticated;

-- The project's hazard log as frozen on a submitted document.
create function private.clinical_safety_hazard_snapshot(p_project uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', h.id, 'ref', h.ref, 'title', h.title, 'status', h.status, 'description', h.description,
      'causes', h.causes, 'effect', h.effect, 'potential_harm', h.potential_harm,
      'existing_controls', h.existing_controls,
      'initial_severity', h.initial_severity, 'initial_likelihood', h.initial_likelihood, 'initial_rating', h.initial_rating,
      'residual_severity', h.residual_severity, 'residual_likelihood', h.residual_likelihood, 'residual_rating', h.residual_rating,
      'source', h.source, 'supplier_ref', h.supplier_ref, 'status_reason', h.status_reason,
      'owner', (select r.name from public.resources r where r.id = h.owner_id),
      'raised_on', h.raised_on, 'reviewed_on', h.reviewed_on,
      'controls', (select coalesce(jsonb_agg(jsonb_build_object('description', c.description, 'status', c.status,
                     'evidence', c.evidence, 'due_date', c.due_date,
                     'owner', (select r.name from public.resources r where r.id = c.owner_id))
                     order by c.sort_order, c.created_at), '[]'::jsonb)
                   from public.hazard_controls c where c.hazard_id = h.id))
    order by h.ref), '[]'::jsonb)
  from public.hazards h where h.project_id = p_project;
$$;
revoke execute on function private.clinical_safety_hazard_snapshot(uuid) from public, anon, authenticated;

-- Submit a version for CSO sign-off. The safety case and hazard log need at least one hazard, and
-- every open or mitigated hazard needs a residual rating. Someone must hold the CSO role (or the
-- project's CSO must be assigned).
create function public.submit_clinical_safety_document(p_id uuid, p_updated_at timestamptz default null)
returns public.clinical_safety_documents
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.clinical_safety_documents;
  s public.project_clinical_safety;
  v_gate uuid;
  v_label text;
  v_missing text[] := '{}';
begin
  select * into d from public.clinical_safety_documents where id = p_id for update;
  if d.id is null or not (d.project_id = any (private.my_editable_project_ids())) then
    raise exception 'You can''t submit this document.' using errcode = '42501';
  end if;
  perform private.assert_module_enabled(d.organisation_id, 'clinical_safety');
  if p_updated_at is not null and d.updated_at <> p_updated_at then
    raise exception 'Someone else changed this document. Reload it and try again.' using errcode = '40001';
  end if;
  if d.status not in ('draft', 'rejected') then
    raise exception 'This version is already submitted or signed off.' using errcode = '22023';
  end if;
  select * into s from public.project_clinical_safety where project_id = d.project_id;
  if s.id is null or not s.applies then
    raise exception 'Set up clinical safety for this project first.' using errcode = '22023', hint = 'clinical_safety_not_set_up';
  end if;
  if coalesce(btrim(d.summary), '') = '' and d.document_id is null then
    v_missing := v_missing || 'a summary or an attached document'::text;
  end if;
  if d.kind in ('safety_case', 'hazard_log') then
    if not exists (select 1 from public.hazards h where h.project_id = d.project_id) then
      v_missing := v_missing || 'at least one hazard in the hazard log'::text;
    end if;
    if exists (select 1 from public.hazards h where h.project_id = d.project_id
               and h.status in ('open', 'mitigated') and h.residual_rating is null) then
      v_missing := v_missing || 'a residual rating on every open or mitigated hazard'::text;
    end if;
  end if;
  if cardinality(v_missing) > 0 then
    raise exception 'Complete these before submitting: %.', array_to_string(v_missing, ', ')
      using errcode = '22023', hint = 'clinical_safety_incomplete';
  end if;
  if s.cso_profile_id is null and not exists (select 1 from public.governance_role_holders h
       where h.organisation_id = d.organisation_id and h.role_key = 'clinical_safety_officer') then
    raise exception 'Nobody holds Clinical Safety Officer. An admin or PMO can assign it in Settings › Governance roles.'
      using errcode = '22023', hint = 'governance_role_unassigned';
  end if;

  select coalesce(l.label, 'Clinical Safety Officer') into v_label
  from (select 1) x
  left join public.lookup_values l on l.organisation_id = d.organisation_id and l.list_key = 'governance_role'
   and l.value = 'clinical_safety_officer';
  insert into public.approval_gates (organisation_id, workspace_id, project_id, entity_type, entity_id,
                                     gate_type, name, status, created_by)
  values (d.organisation_id, d.workspace_id, d.project_id, 'clinical_safety', d.id, 'clinical_safety',
          left(d.title, 200) || ' — CSO sign-off', 'pending', (select auth.uid()))
  returning id into v_gate;
  insert into public.approval_steps (organisation_id, workspace_id, gate_id, step_order, required_role, governance_role)
  values (d.organisation_id, d.workspace_id, v_gate, 1, v_label, 'clinical_safety_officer');

  update public.clinical_safety_documents set status = 'in_review', gate_id = v_gate, submitted_at = now(),
    submitted_by = (select auth.uid()), decided_at = null,
    hazard_snapshot = case when d.kind in ('safety_case', 'hazard_log')
                           then private.clinical_safety_hazard_snapshot(d.project_id) end
  where id = d.id returning * into d;
  return d;
end;
$$;
revoke execute on function public.submit_clinical_safety_document(uuid, timestamptz) from public, anon;
grant execute on function public.submit_clinical_safety_document(uuid, timestamptz) to authenticated;

-- The CSO decides: approved or rejected (with a reason). Where the project has an assigned CSO,
-- only they or a deputy CSO may decide; decide_approval_step checks the role and workspace.
create function public.decide_clinical_safety_document(p_step uuid, p_decision text, p_comment text default null)
returns public.clinical_safety_documents
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.approval_steps;
  d public.clinical_safety_documents;
  v_cso uuid;
begin
  select * into st from public.approval_steps where id = p_step;
  select * into d from public.clinical_safety_documents x
   where st.id is not null and x.gate_id = st.gate_id and x.workspace_id = any (private.my_workspace_ids())
   for update;
  if d.id is null then
    raise exception 'You can''t decide this approval step.' using errcode = '42501';
  end if;
  if d.status <> 'in_review' then
    raise exception 'This document isn''t awaiting sign-off.' using errcode = '22023';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approve or reject.' using errcode = '22023';
  end if;
  if p_decision = 'rejected' and coalesce(btrim(p_comment), '') = '' then
    raise exception 'Say why, so the team can act on it.' using errcode = '22023';
  end if;
  perform private.assert_module_enabled(d.organisation_id, 'clinical_safety');
  select s.cso_profile_id into v_cso from public.project_clinical_safety s where s.project_id = d.project_id;
  if v_cso is not null and v_cso <> (select auth.uid())
     and not exists (select 1 from public.governance_role_holders h
                     where h.organisation_id = d.organisation_id and h.role_key = 'clinical_safety_officer'
                       and h.profile_id = (select auth.uid()) and h.is_deputy) then
    raise exception 'Only this project''s Clinical Safety Officer (or a deputy) can sign this off.'
      using errcode = '42501', hint = 'clinical_safety_cso_only';
  end if;
  perform public.decide_approval_step(p_step, p_decision, p_comment);
  select * into d from public.clinical_safety_documents where id = d.id;
  return d;
end;
$$;
revoke execute on function public.decide_clinical_safety_document(uuid, text, text) from public, anon;
grant execute on function public.decide_clinical_safety_document(uuid, text, text) to authenticated;

-- Admins set the organisation's clinical safety settings: acceptableRating (1–5, the default for
-- new projects), matrixKey (a lookup-scored matrix the organisation can use) and
-- gatePhaseId (null switches the phase gate off). Keys not given are left as they are.
create function public.set_clinical_safety_settings(p_org uuid, p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cur jsonb;
  v_new jsonb;
  v_phase uuid;
begin
  perform private.assert_org_admin(p_org);
  if jsonb_typeof(p_settings) is distinct from 'object' then
    raise exception 'Settings must be an object.' using errcode = '22023';
  end if;
  select coalesce(o.settings -> 'clinicalSafety', '{}'::jsonb) into v_cur from public.organisations o where o.id = p_org;
  v_new := v_cur;
  if p_settings ? 'acceptableRating' then
    if coalesce(p_settings ->> 'acceptableRating', '') !~ '^[1-5]$' then
      raise exception 'The acceptable rating is 1 to 5.' using errcode = '22023';
    end if;
    v_new := v_new || jsonb_build_object('acceptableRating', (p_settings ->> 'acceptableRating')::integer);
  end if;
  if p_settings ? 'matrixKey' then
    -- Ratings are 1–5, so the matrix must be lookup-scored (a product-scored 5×5 runs to 25).
    if not exists (select 1 from public.risk_matrices m where m.key = p_settings ->> 'matrixKey'
                   and (m.organisation_id = p_org or m.organisation_id is null) and m.score_method = 'lookup') then
      raise exception 'Choose a clinical risk matrix that rates hazards 1 to 5.' using errcode = '22023';
    end if;
    v_new := v_new || jsonb_build_object('matrixKey', p_settings ->> 'matrixKey');
  end if;
  if p_settings ? 'gatePhaseId' then
    v_phase := nullif(p_settings ->> 'gatePhaseId', '')::uuid;
    if v_phase is null then
      v_new := v_new - 'gate';
    elsif not exists (select 1 from public.lifecycle_phases l where l.id = v_phase and l.organisation_id = p_org) then
      raise exception 'Choose one of your organisation''s lifecycle phases.' using errcode = '22023';
    else
      v_new := v_new || jsonb_build_object('gate', jsonb_build_object('phaseId', v_phase, 'enabledAt', now(),
                                                                     'enabledBy', (select auth.uid())));
    end if;
  end if;
  update public.organisations o set settings = jsonb_set(o.settings, '{clinicalSafety}', v_new) where o.id = p_org;
  perform private.write_audit(p_org, 'update', 'organisations', p_org,
    jsonb_build_object('event', 'clinical_safety.settings_changed', 'settings', v_new));
  return v_new;
end;
$$;
revoke execute on function public.set_clinical_safety_settings(uuid, jsonb) from public, anon;
grant execute on function public.set_clinical_safety_settings(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 7. Seeding when the module is switched on: the Clinical Safety Officer governance role (the NHS
--    pack already seeds it; other organisations get it here). Inserts only what is missing.
-- ---------------------------------------------------------------------------------------------

create function private.organisations_seed_clinical_safety()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.in_purge() then return new; end if;
  if coalesce(new.settings -> 'modules' -> 'clinical_safety' = 'true'::jsonb, false)
     and not coalesce(old.settings -> 'modules' -> 'clinical_safety' = 'true'::jsonb, false) then
    insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
    select new.id, 'governance_role', 'clinical_safety_officer', 'Clinical Safety Officer',
           coalesce((select max(l.sort_order) from public.lookup_values l
                     where l.organisation_id = new.id and l.list_key = 'governance_role'), 0) + 1
    on conflict (organisation_id, list_key, value) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function private.organisations_seed_clinical_safety() from public, anon, authenticated;
create trigger organisations_16_seed_clinical_safety after update of settings on public.organisations
  for each row execute function private.organisations_seed_clinical_safety();

-- ---------------------------------------------------------------------------------------------
-- 8. Views (security invoker)
-- ---------------------------------------------------------------------------------------------

create view public.v_hazards with (security_invoker = true) as
select h.id, h.organisation_id, h.workspace_id, h.project_id, p.code as project_code, p.name as project_name,
  h.ref, h.title, h.description, h.causes, h.effect, h.potential_harm, h.existing_controls,
  h.risk_matrix_id, h.initial_severity, h.initial_likelihood, h.initial_rating,
  h.residual_severity, h.residual_likelihood, h.residual_rating,
  coalesce(h.residual_rating, h.initial_rating) as current_rating,
  private.matrix_band(private.risk_matrix_json(h.risk_matrix_id), coalesce(h.residual_rating, h.initial_rating)) as current_band,
  (h.status in ('open', 'mitigated') and coalesce(h.residual_rating, h.initial_rating) > coalesce(s.acceptable_rating, 3)) as over_threshold,
  h.status, h.status_reason, h.owner_id, r.name as owner_name, h.source, h.supplier_ref, h.raised_on, h.reviewed_on,
  (select count(*) from public.hazard_controls c where c.hazard_id = h.id)::integer as controls_total,
  (select count(*) from public.hazard_controls c where c.hazard_id = h.id and c.status in ('implemented', 'verified'))::integer as controls_done,
  h.is_sample, h.created_at, h.updated_at
from public.hazards h
join public.projects p on p.id = h.project_id
left join public.project_clinical_safety s on s.project_id = h.project_id
left join public.resources r on r.id = h.owner_id;
revoke all on public.v_hazards from anon, authenticated;
grant select on public.v_hazards to authenticated;

create view public.v_clinical_safety_projects with (security_invoker = true) as
select s.id, s.organisation_id, s.workspace_id, s.project_id, p.code as project_code, p.name as project_name,
  p.phase_id, s.applies, s.standard, s.cso_profile_id, pr.display_name as cso_name, s.acceptable_rating, s.gate_enabled,
  s.go_live_milestone_id, m.ref as go_live_ref, m.title as go_live_title, m.forecast_date as go_live_forecast,
  m.actual_date as go_live_actual, s.notes,
  (select count(*) from public.hazards h where h.project_id = s.project_id and h.status in ('open', 'mitigated'))::integer as open_hazards,
  (select count(*) from public.hazards h where h.project_id = s.project_id and h.status in ('open', 'mitigated')
     and coalesce(h.residual_rating, h.initial_rating) > s.acceptable_rating)::integer as over_threshold,
  (select max(coalesce(h.residual_rating, h.initial_rating)) from public.hazards h
    where h.project_id = s.project_id and h.status in ('open', 'mitigated')) as worst_rating,
  (select jsonb_object_agg(k.kind, jsonb_build_object('approved_version', k.approved_version, 'latest_version', k.latest_version,
                                                     'latest_status', k.latest_status))
     from (select d.kind,
             max(d.version) filter (where d.status = 'approved') as approved_version,
             max(d.version) as latest_version,
             (array_agg(d.status order by d.version desc))[1] as latest_status
           from public.clinical_safety_documents d where d.project_id = s.project_id group by d.kind) k) as documents,
  private.clinical_safety_blockers(s.project_id) as blockers,
  p.is_sample, s.updated_at
from public.project_clinical_safety s
join public.projects p on p.id = s.project_id
left join public.profiles pr on pr.id = s.cso_profile_id
left join public.milestones m on m.id = s.go_live_milestone_id;
revoke all on public.v_clinical_safety_projects from anon, authenticated;
grant select on public.v_clinical_safety_projects to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 9. Report blocks (RB-10 contract, partner-unsafe, owned by the clinical_safety module in
--    src/lib/modules.ts). They cover the report's projects where clinical safety applies.
-- ---------------------------------------------------------------------------------------------

create function private.rb_clinical_hazard_rows(ctx jsonb)
returns table (id uuid, project_id uuid, project text, ref text, title text, status text, rating integer,
               band jsonb, acceptable integer, over boolean, owner text, controls_total integer, controls_done integer,
               reviewed_on date, is_sample boolean)
language sql
stable
set search_path = ''
as $$
  select h.id, h.project_id, p.code || ' ' || p.name, h.ref, h.title, h.status,
    coalesce(h.residual_rating, h.initial_rating),
    private.matrix_band(private.risk_matrix_json(h.risk_matrix_id), coalesce(h.residual_rating, h.initial_rating)),
    s.acceptable_rating,
    h.status in ('open', 'mitigated') and coalesce(h.residual_rating, h.initial_rating) > s.acceptable_rating,
    (select r.name from public.resources r where r.id = h.owner_id),
    (select count(*) from public.hazard_controls c where c.hazard_id = h.id)::integer,
    (select count(*) from public.hazard_controls c where c.hazard_id = h.id and c.status in ('implemented', 'verified'))::integer,
    h.reviewed_on, h.is_sample
  from public.hazards h
  join public.project_clinical_safety s on s.project_id = h.project_id and s.applies
  join public.projects p on p.id = h.project_id
  where h.organisation_id = nullif(ctx ->> 'organisation_id', '')::uuid
    and h.project_id = any (private.rb_projects(ctx));
$$;

-- clinical_hazards_by_rating: open and mitigated hazards counted by current rating (residual, else
-- initial), overall and per project. Config: include_closed (default false).
create function private.rb_clinical_hazards_by_rating(ctx jsonb, cfg jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with r as (select * from private.rb_clinical_hazard_rows(ctx)
             where coalesce((cfg ->> 'include_closed')::boolean, false) or status in ('open', 'mitigated'))
  select jsonb_build_object(
    'total', (select count(*) from r),
    'over_threshold', (select count(*) from r where over),
    -- Every rating 1–5, labelled from the organisation's clinical matrix.
    'ratings', (select jsonb_agg(jsonb_build_object('rating', g.n,
        'label', private.matrix_band(m.j, g.n) ->> 'label',
        'colour', private.matrix_band(m.j, g.n) ->> 'colour',
        'count', (select count(*) from r where r.rating = g.n)) order by g.n)
      from generate_series(1, 5) g(n)
      cross join (select private.risk_matrix_json(private.clinical_safety_matrix_id(
                    nullif(ctx ->> 'organisation_id', '')::uuid)) as j) m),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('project_id', x.project_id, 'project', x.project,
        'counts', x.counts, 'over_threshold', x.over_n, 'total', x.total) order by x.project)
      from (select pr.project_id, pr.project, count(*) as total, count(*) filter (where pr.over) as over_n,
                   (select jsonb_object_agg(z.rating::text, z.n)
                      from (select r3.rating, count(*) as n from r r3
                            where r3.project_id = pr.project_id group by r3.rating) z) as counts
            from r pr group by pr.project_id, pr.project) x), '[]'));
$$;

-- clinical_hazards_over_threshold: open and mitigated hazards above their project's acceptable
-- rating, worst first, with owners and control progress. Config: limit (default 20).
create function private.rb_clinical_hazards_over_threshold(ctx jsonb, cfg jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with r as (select * from private.rb_clinical_hazard_rows(ctx) where over)
  select jsonb_build_object(
    'count', (select count(*) from r),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'project', x.project, 'ref', x.ref,
        'title', x.title, 'status', x.status, 'rating', x.rating, 'band', x.band ->> 'label',
        'colour', x.band ->> 'colour', 'acceptable', x.acceptable, 'owner', x.owner,
        'controls_total', x.controls_total, 'controls_done', x.controls_done, 'reviewed_on', x.reviewed_on,
        'is_sample', x.is_sample) order by x.rating desc, x.project, x.ref)
      from (select * from r order by rating desc, project, ref
            limit least(greatest(coalesce((cfg ->> 'limit')::integer, 20), 1), 100)) x), '[]'));
$$;

-- clinical_safety_status: each project in scope where clinical safety applies: standard, CSO,
-- safety case and CRMP status, hazards, go-live and readiness.
create function private.rb_clinical_safety_status(ctx jsonb, cfg jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with r as (
    select v.* from public.v_clinical_safety_projects v
    where v.organisation_id = nullif(ctx ->> 'organisation_id', '')::uuid and v.applies
      and v.project_id = any (private.rb_projects(ctx))
  )
  select jsonb_build_object(
    'total', (select count(*) from r),
    'ready', (select count(*) from r where cardinality(r.blockers) = 0),
    'gate_phase_on', private.clinical_safety_gate_order(nullif(ctx ->> 'organisation_id', '')::uuid) is not null,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('project_id', r.project_id,
        'project', r.project_code || ' ' || r.project_name, 'standard', r.standard, 'cso', r.cso_name,
        'safety_case', r.documents -> 'safety_case', 'crmp', r.documents -> 'crmp',
        'open_hazards', r.open_hazards, 'over_threshold', r.over_threshold, 'worst_rating', r.worst_rating,
        'acceptable', r.acceptable_rating, 'go_live', r.go_live_title, 'go_live_forecast', r.go_live_forecast,
        'go_live_actual', r.go_live_actual, 'ready', cardinality(r.blockers) = 0, 'blockers', to_jsonb(r.blockers),
        'is_sample', r.is_sample)
      order by cardinality(r.blockers) = 0, r.go_live_forecast nulls last, r.project_code) from r), '[]'));
$$;

revoke all on function private.rb_clinical_hazard_rows(jsonb), private.rb_clinical_hazards_by_rating(jsonb, jsonb),
  private.rb_clinical_hazards_over_threshold(jsonb, jsonb), private.rb_clinical_safety_status(jsonb, jsonb)
  from public, anon;
grant execute on function private.rb_clinical_hazard_rows(jsonb), private.rb_clinical_hazards_by_rating(jsonb, jsonb),
  private.rb_clinical_hazards_over_threshold(jsonb, jsonb), private.rb_clinical_safety_status(jsonb, jsonb)
  to authenticated, service_role;

-- Partner safety: clinical safety never reaches partner organisations. Previous list (NHS-4 part
-- 4) plus the three blocks.
create or replace function private.partner_unsafe_blocks()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['resource_summary', 'data_quality', 'baf_summary', 'baf_above_appetite', 'baf_linkage',
                   'assurance_by_programme', 'impact_assessment_status', 'impact_assessments_awaiting',
                   'impact_negative_impacts', 'efficiency_summary', 'efficiency_breakdown',
                   'efficiency_schemes_at_risk', 'efficiency_recurrent', 'clinical_hazards_by_rating',
                   'clinical_hazards_over_threshold', 'clinical_safety_status']; $$;
