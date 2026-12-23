-- Full test fixes (23/12/2026): business case documents, deciding a case with no approval route,
-- and issued tasks that the person can't open. For Chris: run it in the Supabase SQL editor
-- BEFORE merging the pull request. Same SQL as migration 20261223213000_full_test_fixes.
--
-- Additive: two functions are replaced (document_defaults, work_item_offers_guard) and three are
-- new. No table, policy or row is dropped or deleted. Runs as one transaction: if anything fails,
-- nothing changes. On 23/12/2026 the two replaced functions on production were identical to the
-- repo's versions. Tests: supabase/tests/full_test_fixes.sql.

begin;

-- 1. Documents on a project's business case.
-- tenant_guard copies the business case's project_id onto the new document, and documents_check1
-- then refuses it, because only a document with scope 'project' may have one. The document belongs
-- to the business case, which already knows its project, so project_id is cleared again here
-- (this trigger runs straight after tenant_guard). Nothing else in the function changes.
create or replace function private.document_defaults()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'archived_at' - 'project_id') is distinct from (to_jsonb(old) - 'archived_at' - 'project_id')
       or (new.scope <> 'business_case' and new.project_id is distinct from old.project_id) then
      raise exception 'Documents are immutable; upload a new version instead' using errcode = '42501';
    end if;
    if new.scope = 'business_case' then new.project_id := old.project_id; end if;
    return new;
  end if;
  if new.scope = 'business_case' then new.project_id := null; end if;
  new.version := coalesce((select max(d.version) from public.documents d
    where d.file_name = new.file_name
      and d.project_id is not distinct from new.project_id
      and d.programme_id is not distinct from new.programme_id
      and d.capability_id is not distinct from new.capability_id
      and d.business_case_id is not distinct from new.business_case_id), 0) + 1;
  new.storage_path := concat_ws('/', new.organisation_id, new.workspace_id, new.scope,
    coalesce(new.project_id, new.programme_id, new.capability_id, new.business_case_id), new.id, new.file_name);
  return new;
end;
$function$;

-- 2. Deciding a business case that no approval route covers.
-- Submitting opens approval steps only when the Five Case module is on and a route is set for the
-- stage. Otherwise nobody could approve or reject the version, and no new one could be started.
-- PMO and admins of the case's workspace can now decide it. The decision is recorded as a one-step
-- approval (approval_gates / approval_steps), so it goes through decide_approval_step and the
-- existing trigger that moves the version on, and it shows who decided, when and why. A version
-- that has approval steps still follows its route.
create or replace function public.decide_business_case(p_version_id uuid, p_decision text, p_comment text default null)
returns public.business_case_versions
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v public.business_case_versions;
  v_case public.business_cases;
  v_gate uuid;
  v_step uuid;
begin
  select * into v from public.business_case_versions where id = p_version_id for update;
  if v.id is null or not (v.workspace_id = any (private.my_workspace_ids('pmo'))) then
    raise exception 'Only the PMO or an admin can decide this business case.' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Choose approve or reject.' using errcode = '22023';
  end if;
  if v.status <> 'submitted' then
    raise exception 'Only a submitted business case can be decided.' using errcode = '22023';
  end if;
  if exists (select 1 from public.approval_gates g
             where g.entity_type = 'business_case_version' and g.entity_id = v.id) then
    raise exception 'This business case follows its approval route. Decide each step in the approval panel.'
      using errcode = '42501', hint = 'business_case_gate';
  end if;
  select * into v_case from public.business_cases where id = v.business_case_id;
  insert into public.approval_gates (organisation_id, workspace_id, project_id, entity_type, entity_id, gate_type, name)
  values (v.organisation_id, v.workspace_id, v_case.project_id, 'business_case_version', v.id, 'business_case',
          left('Business case approval: ' || v_case.title || ' v' || v.version, 200))
  returning id into v_gate;
  insert into public.approval_steps (organisation_id, workspace_id, gate_id, step_order, required_role)
  values (v.organisation_id, v.workspace_id, v_gate, 1, 'PMO or admin')
  returning id into v_step;
  perform public.decide_approval_step(v_step, p_decision, p_comment);
  select * into v from public.business_case_versions where id = v.id;
  return v;
end;
$function$;
revoke execute on function public.decide_business_case(uuid, text, text) from public, anon;
grant execute on function public.decide_business_case(uuid, text, text) to authenticated;

-- 3. Issued tasks only go to people who can open the project.
-- The task, its offer and the project are read through the project's workspace (or a share), so
-- someone outside both was told about a task they could never see, accept or decline.
create or replace function private.member_can_open_project(p_profile uuid, p_project uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.projects p
    join public.organisation_members om on om.organisation_id = p.organisation_id and om.profile_id = p_profile
    where p.id = p_project
      and (om.role >= 'pmo'
           or exists (select 1 from public.workspace_members wm
                      where wm.workspace_id = p.workspace_id and wm.profile_id = p_profile)
           or exists (select 1 from public.project_shares s
                      where s.project_id = p.id
                        and (s.profile_id = p_profile
                             or exists (select 1 from public.workspace_members sm
                                        where sm.workspace_id = s.target_workspace_id and sm.profile_id = p_profile)))));
$function$;
revoke execute on function private.member_can_open_project(uuid, uuid) from public, anon, authenticated;

-- For the Issue task form: people with an ORMO login who can't open this project.
create or replace function public.people_without_project_access(p_project uuid)
returns uuid[]
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not private.can_edit_project(p_project) then
    raise exception 'You can''t issue tasks on this project.' using errcode = '42501';
  end if;
  return (
    select coalesce(array_agg(r.id), '{}')
    from public.projects p
    join public.resources r on r.organisation_id = p.organisation_id
    where p.id = p_project and r.profile_id is not null
      and not private.member_can_open_project(r.profile_id, p.id));
end;
$function$;
revoke execute on function public.people_without_project_access(uuid) from public, anon;
grant execute on function public.people_without_project_access(uuid) to authenticated;

-- The same rule where the offer is written. People without a login are unaffected (the issuer or
-- the PMO answers for them), as are seed and service writes. The rest is unchanged.
create or replace function private.work_item_offers_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_person public.resources;
begin
  if tg_op = 'INSERT' then
    -- Signed-in users issue offers unanswered; seed and service writes may load history.
    if (select auth.uid()) is not null then
      new.response := null; new.proposed_date := null; new.comment := null;
      new.responded_at := null; new.responded_by := null;
      select * into v_person from public.resources where id = new.issued_to;
      if v_person.profile_id is not null
         and not private.member_can_open_project(v_person.profile_id, new.project_id) then
        raise exception '% can''t open this project, so they wouldn''t see the task. Share the project with them first.', v_person.name
          using errcode = '42501', hint = 'assignee_no_access';
      end if;
    end if;
    return new;
  end if;
  if old.response is not null then
    raise exception 'An offer response cannot be changed; issue a new offer instead' using errcode = '42501';
  end if;
  if (new.work_item_id, new.issued_by, new.issued_to, new.issued_at, new.acknowledgement_due_date, new.created_at, new.created_by)
     is distinct from (old.work_item_id, old.issued_by, old.issued_to, old.issued_at, old.acknowledgement_due_date, old.created_at, old.created_by) then
    raise exception 'Only the response fields of an offer can be recorded' using errcode = '42501';
  end if;
  if new.response is not null and (select auth.uid()) is not null then
    new.responded_at := now();
    new.responded_by := (select auth.uid());
  end if;
  return new;
end;
$function$;

-- Record this migration, and 20261223160000 (docs/sql/delete-used-workspace.sql, already run).
insert into supabase_migrations.schema_migrations (version, name)
values ('20261223160000', 'delete_used_workspace'), ('20261223213000', 'full_test_fixes')
on conflict (version) do nothing;

commit;

-- Check: should show 5 functions and 2 migrations.
select (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where (n.nspname, p.proname) in (('private', 'document_defaults'), ('private', 'work_item_offers_guard'),
          ('private', 'member_can_open_project'), ('public', 'decide_business_case'),
          ('public', 'people_without_project_access'))) as functions,
       (select count(*) from supabase_migrations.schema_migrations
        where version in ('20261223160000', '20261223213000')) as migrations;
