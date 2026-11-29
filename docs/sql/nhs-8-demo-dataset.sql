-- Copy of supabase/migrations/20261129213000_nhs_8_demo_dataset.sql for review (NHS-8).
-- Apply the migration file, not this copy. remove_sample_data's delete of sample-marked efficiency targets is inside a function, not run by the migration.
-- NHS-8: NHS demo dataset and sales readiness (docs/nhs-module-plan.md § NHS-8,
-- docs/sql/nhs-8-demo-dataset.sql). Written 29/11/2026: tested on the local Postgres only, NOT
-- applied to production. Apply after 20261129204000_nhs_6_clinical_safety.
--
-- Nothing here is destructive in itself: one new helper, one new RPC, and two functions replaced
-- with their previous body plus a marked change:
--   private.seed_module_defaults: the 'core' step of the NHS pack also adds the NHS starter
--     directorates to the Business units list (only missing values; nothing renamed or removed).
--   public.remove_sample_data: also sets sample efficiency schemes to rejected, closes sample
--     strategic risks, archives the sample committee and deletes the sample efficiency targets
--     (settings rows the seeder marked; no project record is deleted).
--
-- Design
-- - public.seed_nhs_sample_data(org): organisation admins add a sample NHS trust on top of the
--   sample portfolio (GL-9; added first if there is none). Every record is is_sample where the
--   table has the flag, so report selection, the gates and billing ignore it, and Settings › Data
--   › Remove sample data archives it. Each part is added only while its module is on:
--     * always: three sample programmes (Elective recovery, Digital transformation, Integrated
--       care: frailty) with four projects and milestones;
--     * efficiency: 18 CIP schemes across every stage in five directorates, monthly plan, actual
--       and forecast values for the current financial year, and directorate targets;
--     * impact_assessment: an approved QIA, one awaiting sign-off and a draft on a scheme;
--     * clinical_safety: the EPMA project with a hazard log (5 hazards, controls), an approved
--       CRMP and a safety case awaiting CSO sign-off;
--     * five_case: an Outpatient transformation case with an approved SOC and a draft OBC;
--     * assurance: a Finance & Performance Committee (sample) with four BAF risks and actions,
--       and a draft committee pack from its template.
--   The ICS programme has no partner shares: shares need a second organisation and new shares are
--   paused (GL-10), so it is described, not shared.
-- - Refused (hint nhs_sample_exists) while NHS sample data is active, and (hint nhs_modules_off)
--   when none of the NHS modules is on.

-- ---------------------------------------------------------------------------------------------
-- 1. NHS starter directorates (please validate)
-- ---------------------------------------------------------------------------------------------

create function private.nhs_starter_directorates()
returns table (value text, sort_order integer)
language sql
immutable
set search_path = ''
as $$
  select v.value, v.sort_order from (values
    ('Medicine', 1), ('Surgery', 2), ('Women''s and Children''s', 3),
    ('Clinical Support Services', 4), ('Corporate Services', 5)) v(value, sort_order);
$$;
revoke execute on function private.nhs_starter_directorates() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. seed_module_defaults: previous body (NHS-4) plus the NHS starter directorates in 'core'
-- ---------------------------------------------------------------------------------------------

create or replace function private.seed_module_defaults(p_org uuid, p_module text, p_pack text DEFAULT 'general'::text, p_apply boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_items jsonb := '[]'::jsonb;
  v_more jsonb;
  v_map jsonb;
begin
  if p_module <> 'core' and not (p_module = any (private.module_keys())) then
    raise exception 'Unknown module %', p_module using errcode = '22023';
  end if;

  if p_module = 'core' then
    select coalesce(jsonb_agg(jsonb_build_object('list', 'governance_role', 'value', r.value, 'label', r.label)
                              order by r.sort_order), '[]'::jsonb)
      into v_items
    from private.pack_governance_roles(p_pack) r
    where not exists (select 1 from public.lookup_values l
                      where l.organisation_id = p_org and l.list_key = 'governance_role' and l.value = r.value);
    if p_apply then
      insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
      select p_org, 'governance_role', r.value, r.label,
             r.sort_order + coalesce((select max(l.sort_order) from public.lookup_values l
                                      where l.organisation_id = p_org and l.list_key = 'governance_role'), 0)
      from private.pack_governance_roles(p_pack) r
      on conflict (organisation_id, list_key, value) do nothing;
    end if;
  end if;

  -- NHS-8: NHS starter directorates in the Business units list (labelled "Directorate" by the NHS
  -- terminology). Only values the organisation doesn't have are added; nothing is renamed, hidden
  -- or removed (NHS-0 rule 4).
  if p_module = 'core' and p_pack = 'nhs' then
    select coalesce(jsonb_agg(jsonb_build_object('list', 'business_unit', 'value', d.value, 'label', d.value)
                              order by d.sort_order), '[]'::jsonb)
      into v_more
    from private.nhs_starter_directorates() d
    where not exists (select 1 from public.lookup_values l
                      where l.organisation_id = p_org and l.list_key = 'business_unit'
                        and (l.value = d.value or lower(l.label) = lower(d.value)));
    v_items := v_items || v_more;
    if p_apply then
      insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
      select p_org, 'business_unit', d.value, d.value,
             d.sort_order + coalesce((select max(l.sort_order) from public.lookup_values l
                                      where l.organisation_id = p_org and l.list_key = 'business_unit'), 0)
      from private.nhs_starter_directorates() d
      where not exists (select 1 from public.lookup_values l
                        where l.organisation_id = p_org and l.list_key = 'business_unit'
                          and lower(l.label) = lower(d.value))
      on conflict (organisation_id, list_key, value) do nothing;
    end if;
  end if;

  -- NHS-1: board assurance.
  if p_module = 'assurance' then
    select coalesce(jsonb_agg(jsonb_build_object('list', 'risk_appetite', 'value', r.value, 'label', r.label)
                              order by r.sort_order), '[]'::jsonb)
      into v_more
    from private.risk_appetite_levels() r
    where not exists (select 1 from public.lookup_values l
                      where l.organisation_id = p_org and l.list_key = 'risk_appetite' and l.value = r.value);
    v_items := v_items || v_more;
    if p_apply then
      insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
      select p_org, 'risk_appetite', r.value, r.label,
             r.sort_order + coalesce((select max(l.sort_order) from public.lookup_values l
                                      where l.organisation_id = p_org and l.list_key = 'risk_appetite'), 0)
      from private.risk_appetite_levels() r
      on conflict (organisation_id, list_key, value) do nothing;
    end if;

    if p_pack = 'nhs' and not exists (select 1 from public.organisations o
                                      where o.id = p_org and coalesce(o.settings -> 'assurance' ->> 'matrixKey', '') <> '') then
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'setting', 'assurance.matrixKey', 'value', 'nhs_5x5', 'label', 'NHS 5×5 matrix for new strategic risks'));
      if p_apply then
        update public.organisations o
           set settings = jsonb_set(o.settings, '{assurance}',
                                    coalesce(o.settings -> 'assurance', '{}'::jsonb) || '{"matrixKey":"nhs_5x5"}'::jsonb)
         where o.id = p_org;
      end if;
    end if;
  end if;

  -- NHS-2: NHS benefit categories, measure unit presets and default classifications. NHS-only by
  -- nature, so the same whichever pack the organisation has.
  if p_module = 'benefit_categories_nhs' then
    select coalesce(jsonb_agg(jsonb_build_object('list', 'benefit_category', 'value', c.value, 'label', c.label)
                              order by c.sort_order), '[]'::jsonb)
      into v_more
    from private.nhs_benefit_categories() c
    where not exists (select 1 from public.lookup_values l
                      where l.organisation_id = p_org and l.list_key = 'benefit_category' and l.value = c.value);
    v_items := v_items || v_more;

    select coalesce(jsonb_agg(jsonb_build_object('list', 'measure_unit', 'value', u.value, 'label', u.label)
                              order by u.sort_order), '[]'::jsonb)
      into v_more
    from private.measure_unit_presets() u
    where not exists (select 1 from public.lookup_values l
                      where l.organisation_id = p_org and l.list_key = 'measure_unit' and l.value = u.value);
    v_items := v_items || v_more;

    -- Default classification for each NHS category the organisation hasn't mapped yet.
    select coalesce(jsonb_object_agg(c.value, c.classification::text), '{}'::jsonb)
      into v_map
    from private.nhs_benefit_categories() c, public.organisations o
    where o.id = p_org
      and not coalesce(o.settings -> 'benefits' -> 'categoryClassification' ? c.value, false);
    if v_map <> '{}'::jsonb then
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'setting', 'benefits.categoryClassification', 'value', v_map,
        'label', 'Default cash-releasing / non-cash classification for the NHS benefit categories'));
    end if;

    if p_apply then
      insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
      select p_org, 'benefit_category', c.value, c.label,
             c.sort_order + coalesce((select max(l.sort_order) from public.lookup_values l
                                      where l.organisation_id = p_org and l.list_key = 'benefit_category'), 0)
      from private.nhs_benefit_categories() c
      on conflict (organisation_id, list_key, value) do nothing;

      insert into public.lookup_values (organisation_id, list_key, value, label, sort_order)
      select p_org, 'measure_unit', u.value, u.label,
             u.sort_order + coalesce((select max(l.sort_order) from public.lookup_values l
                                      where l.organisation_id = p_org and l.list_key = 'measure_unit'), 0)
      from private.measure_unit_presets() u
      on conflict (organisation_id, list_key, value) do nothing;

      if v_map <> '{}'::jsonb then
        update public.organisations o
           set settings = jsonb_set(
                 case when jsonb_typeof(o.settings -> 'benefits') = 'object' then o.settings
                      else o.settings || jsonb_build_object('benefits', '{}'::jsonb) end,
                 '{benefits,categoryClassification}',
                 v_map || coalesce(case when jsonb_typeof(o.settings -> 'benefits' -> 'categoryClassification') = 'object'
                                        then o.settings -> 'benefits' -> 'categoryClassification' end, '{}'::jsonb))
         where o.id = p_org;
      end if;
    end if;
  end if;

  -- NHS-4: efficiency categories (private.seed_efficiency_defaults).
  if p_module = 'efficiency' then
    v_items := v_items || private.seed_efficiency_defaults(p_org, p_pack, p_apply);
  end if;

  return v_items;
end;
$function$;

-- ---------------------------------------------------------------------------------------------
-- 3. seed_nhs_sample_data
-- ---------------------------------------------------------------------------------------------

-- Answers for every item of a template list: neutral, with overrides by key.
create function private.nhs_sample_answers(p_items jsonb, p_overrides jsonb default '{}')
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(d ->> 'key', jsonb_build_object('impact', 'neutral',
           'description', 'No material change expected.', 'evidence', 'Reviewed with the service leads.')), '{}'::jsonb)
         || coalesce(p_overrides, '{}'::jsonb)
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) d;
$$;
revoke execute on function private.nhs_sample_answers(jsonb, jsonb) from public, anon, authenticated;

-- A sign-off gate for a sample record: one step per governance role, all decided (approved) or
-- none (pending).
create function private.nhs_sample_gate(p_org uuid, p_ws uuid, p_project uuid, p_entity_type text,
                                        p_entity uuid, p_gate_type text, p_name text, p_roles text[],
                                        p_approved boolean, p_by uuid, p_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gate uuid;
  i integer;
begin
  insert into public.approval_gates (organisation_id, workspace_id, project_id, entity_type, entity_id, gate_type,
                                     name, status, decided_at, created_by)
  values (p_org, p_ws, p_project, p_entity_type, p_entity, p_gate_type, p_name,
          case when p_approved then 'approved' else 'pending' end, case when p_approved then p_at end, p_by)
  returning id into v_gate;
  for i in 1 .. cardinality(p_roles) loop
    insert into public.approval_steps (organisation_id, workspace_id, gate_id, step_order, required_role,
                                       governance_role, decision, decided_at, approver_id, comment)
    values (p_org, p_ws, v_gate, i,
            coalesce((select l.label from public.lookup_values l where l.organisation_id = p_org
                        and l.list_key = 'governance_role' and l.value = p_roles[i]), initcap(replace(p_roles[i], '_', ' '))),
            p_roles[i], case when p_approved then 'approved' end, case when p_approved then p_at end,
            case when p_approved then p_by end, case when p_approved then 'Sample sign-off.' end);
  end loop;
  return v_gate;
end;
$$;
revoke execute on function private.nhs_sample_gate(uuid, uuid, uuid, text, uuid, text, text, text[], boolean, uuid, timestamptz)
  from public, anon, authenticated;

create function public.seed_nhs_sample_data(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := current_date;
  v_pack text;
  v_ws uuid;
  v_res uuid;
  v_phases uuid[];
  v_portfolio uuid;
  v_prog_elective uuid;
  v_prog_digital uuid;
  v_prog_ics uuid;
  v_theatres uuid;
  v_outpatients uuid;
  v_epma uuid;
  v_wards uuid;
  v_golive uuid;
  v_fy integer;
  v_fy_start date;
  v_this_month date := date_trunc('month', current_date)::date;
  v_scheme uuid;
  v_daycase uuid;
  v_schemes integer := 0;
  v_template jsonb;
  v_ia uuid;
  v_gate uuid;
  v_hazard uuid;
  v_doc uuid;
  v_case uuid;
  v_version uuid;
  v_forum uuid;
  v_report uuid;
  v_risk uuid;
  v_matrix uuid;
  v_out jsonb := '{}'::jsonb;
  s record;
  h record;
  m integer;
  v_month date;
  v_plan numeric;
  v_rec numeric;
begin
  if v_uid is null then
    raise exception 'Sign in to add sample data' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organisation_members m
                 where m.organisation_id = p_org and m.profile_id = v_uid and m.role = 'admin') then
    raise exception 'Only an organisation admin can add sample data' using errcode = '42501';
  end if;
  if not (private.module_enabled(p_org, 'efficiency') or private.module_enabled(p_org, 'assurance')
          or private.module_enabled(p_org, 'impact_assessment') or private.module_enabled(p_org, 'clinical_safety')
          or private.module_enabled(p_org, 'five_case')) then
    raise exception 'Switch on the NHS pack, or at least one NHS module, in Settings › Modules first.'
      using errcode = 'P0001', hint = 'nhs_modules_off';
  end if;
  if exists (select 1 from public.programmes g where g.organisation_id = p_org and g.is_sample
             and g.archived_at is null and g.name = 'Elective recovery') then
    raise exception 'This organisation already has the NHS sample data' using errcode = 'P0001', hint = 'nhs_sample_exists';
  end if;

  -- The sample portfolio (GL-9), added first when there is none.
  select p.id, p.workspace_id into v_portfolio, v_ws from public.portfolios p
   where p.organisation_id = p_org and p.is_sample and p.archived_at is null order by p.created_at limit 1;
  if v_portfolio is null then
    perform public.seed_sample_data(p_org);
    select p.id, p.workspace_id into v_portfolio, v_ws from public.portfolios p
     where p.organisation_id = p_org and p.is_sample and p.archived_at is null order by p.created_at limit 1;
  end if;
  select coalesce(o.settings ->> 'pack', 'general') into v_pack from public.organisations o where o.id = p_org;
  if v_pack = 'nhs' then
    perform private.seed_module_defaults(p_org, 'core', 'nhs', true);
  end if;
  select r.id into v_res from public.resources r where r.organisation_id = p_org and r.profile_id = v_uid limit 1;
  select array_agg(l.id order by l.sort_order) into v_phases from public.lifecycle_phases l where l.organisation_id = p_org;
  v_fy_start := make_date(extract(year from v_today)::integer, private.org_financial_year_start(p_org), 1);
  if v_fy_start > v_today then
    v_fy_start := (v_fy_start - interval '1 year')::date;
  end if;
  v_fy := extract(year from v_fy_start)::integer;

  -- Programmes and projects.
  insert into public.programmes (organisation_id, workspace_id, portfolio_id, name, description, manager_id, sponsor_id,
                                 start_date, finish_date, is_sample)
  values (p_org, v_ws, v_portfolio, 'Elective recovery',
          'Sample NHS programme: reduce waiting lists through theatre and outpatient productivity.',
          v_res, v_res, v_today - 300, v_today + 420, true)
  returning id into v_prog_elective;
  insert into public.programmes (organisation_id, workspace_id, portfolio_id, name, description, manager_id, sponsor_id,
                                 start_date, finish_date, is_sample)
  values (p_org, v_ws, v_portfolio, 'Digital transformation',
          'Sample NHS programme: electronic prescribing and the electronic patient record.',
          v_res, v_res, v_today - 400, v_today + 500, true)
  returning id into v_prog_digital;
  insert into public.programmes (organisation_id, workspace_id, portfolio_id, name, description, manager_id, sponsor_id,
                                 start_date, finish_date, is_sample)
  values (p_org, v_ws, v_portfolio, 'Integrated care: frailty (ICS)',
          'Sample system programme run with partner trusts, community services and primary care. In a live ICS '
          || 'it would be shared with partner organisations (Partner programmes).',
          v_res, v_res, v_today - 200, v_today + 600, true)
  returning id into v_prog_ics;

  insert into public.projects (organisation_id, workspace_id, programme_id, name, code, manager_id, sponsor_id, tier,
                               phase_id, state, priority, start_date, finish_date, baseline_finish_date, is_sample)
  values (p_org, v_ws, v_prog_elective, 'Theatre productivity', '', v_res, v_res, 'medium',
          v_phases[least(4, cardinality(v_phases))], 'active', 'high', v_today - 180, v_today + 150, v_today + 120, true)
  returning id into v_theatres;
  insert into public.projects (organisation_id, workspace_id, programme_id, name, code, manager_id, sponsor_id, tier,
                               phase_id, state, priority, start_date, finish_date, baseline_finish_date, is_sample)
  values (p_org, v_ws, v_prog_elective, 'Outpatient transformation', '', v_res, v_res, 'large',
          v_phases[least(2, cardinality(v_phases))], 'active', 'high', v_today - 90, v_today + 400, v_today + 400, true)
  returning id into v_outpatients;
  insert into public.projects (organisation_id, workspace_id, programme_id, name, code, manager_id, sponsor_id, tier,
                               phase_id, state, priority, start_date, finish_date, baseline_finish_date, is_sample)
  values (p_org, v_ws, v_prog_digital, 'Electronic prescribing (EPMA)', '', v_res, v_res, 'large',
          v_phases[least(3, cardinality(v_phases))], 'active', 'critical', v_today - 270, v_today + 120, v_today + 90, true)
  returning id into v_epma;
  insert into public.projects (organisation_id, workspace_id, programme_id, name, code, manager_id, sponsor_id, tier,
                               phase_id, state, priority, start_date, finish_date, baseline_finish_date, is_sample)
  values (p_org, v_ws, v_prog_ics, 'Virtual wards', '', v_res, v_res, 'medium',
          v_phases[least(3, cardinality(v_phases))], 'active', 'high', v_today - 150, v_today + 210, v_today + 210, true)
  returning id into v_wards;

  insert into public.milestones (organisation_id, workspace_id, project_id, title, type, owner_id, baseline_date,
                                 forecast_date, actual_date, is_sample)
  values
    (p_org, v_ws, v_theatres, 'Six-four-two scheduling live', 'delivery', v_res, v_today - 30, v_today - 30, v_today - 28, true),
    (p_org, v_ws, v_theatres, 'Theatre utilisation at 85%', 'key_date', v_res, v_today + 90, v_today + 120, null, true),
    (p_org, v_ws, v_outpatients, 'Outline business case approved', 'approval', v_res, v_today + 45, v_today + 60, null, true),
    (p_org, v_ws, v_wards, 'Frailty virtual ward open', 'delivery', v_res, v_today + 60, v_today + 60, null, true),
    (p_org, v_ws, v_epma, 'Pharmacy configuration complete', 'delivery', v_res, v_today - 20, v_today - 10, v_today - 10, true);
  insert into public.milestones (organisation_id, workspace_id, project_id, title, type, owner_id, baseline_date,
                                 forecast_date, is_sample)
  values (p_org, v_ws, v_epma, 'EPMA go-live (pilot wards)', 'delivery', v_res, v_today + 60, v_today + 75, true)
  returning id into v_golive;
  v_out := v_out || jsonb_build_object('portfolio_id', v_portfolio,
    'programme_ids', jsonb_build_array(v_prog_elective, v_prog_digital, v_prog_ics),
    'project_ids', jsonb_build_array(v_theatres, v_outpatients, v_epma, v_wards));

  -- Efficiency programme (CIP): 18 schemes across the stages, monthly values for this year.
  if private.module_enabled(p_org, 'efficiency') then
    perform private.seed_module_defaults(p_org, 'efficiency', v_pack, true);
    insert into public.efficiency_targets (organisation_id, workspace_id, financial_year, business_unit, amount, note)
    select p_org, v_ws, v_fy, t.unit, t.amount, 'Sample target'
    from (values ('Medicine', 3800000), ('Surgery', 3500000), ('Women''s and Children''s', 1600000),
                 ('Clinical Support Services', 2100000), ('Corporate Services', 1900000)) t(unit, amount)
    where not exists (select 1 from public.efficiency_targets x where x.workspace_id = v_ws
                      and x.financial_year = v_fy and x.business_unit = t.unit);

    for s in
      select * from (values
        (1, 'Reduce agency nursing spend', 'Medicine', 'agency_bank', 'pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 900000, 0, 0.85),
        (2, 'Medical locum rate card', 'Medicine', 'agency_bank', 'pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 450000, 0, 1.0),
        (3, 'Discharge to assess: length of stay', 'Medicine', 'clinical_productivity', 'non_pay', 'recurrent', 'fully_developed', 'fully_developed_not_started', 1200000, 4, 1.0),
        (4, 'Biosimilar switching', 'Medicine', 'medicines', 'non_pay', 'recurrent', 'delivered', 'fully_developed_in_delivery', 380000, 0, 1.05),
        (5, 'Theatre session utilisation', 'Surgery', 'clinical_productivity', 'non_pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 1100000, 1, 0.7),
        (6, 'Orthopaedic implant procurement', 'Surgery', 'procurement', 'non_pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 520000, 0, 0.95),
        (7, 'Day case conversion', 'Surgery', 'clinical_productivity', 'non_pay', 'recurrent', 'plan_in_progress', 'plans_in_progress', 650000, 6, 1.0),
        (8, 'Surgical bank staff review', 'Surgery', 'workforce', 'pay', 'mixed', 'opportunity', 'opportunity', 400000, 8, 1.0),
        (9, 'Maternity rostering', 'Women''s and Children''s', 'workforce', 'pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 300000, 2, 0.9),
        (10, 'Paediatric outpatient follow-up', 'Women''s and Children''s', 'clinical_productivity', 'non_pay', 'recurrent', 'plan_in_progress', 'plans_in_progress', 280000, 5, 1.0),
        (11, 'Pathology managed service', 'Clinical Support Services', 'procurement', 'non_pay', 'recurrent', 'fully_developed', 'fully_developed_not_started', 750000, 3, 1.0),
        (12, 'Radiology outsourcing reduction', 'Clinical Support Services', 'clinical_productivity', 'non_pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 600000, 0, 0.6),
        (13, 'Pharmacy stock holding', 'Clinical Support Services', 'medicines', 'non_pay', 'non_recurrent', 'delivered', 'fully_developed_in_delivery', 220000, 0, 1.0),
        (14, 'Estates energy contract', 'Corporate Services', 'estates', 'non_pay', 'recurrent', 'in_delivery', 'fully_developed_in_delivery', 480000, 0, 1.0),
        (15, 'Corporate vacancy control', 'Corporate Services', 'corporate', 'pay', 'non_recurrent', 'in_delivery', 'fully_developed_in_delivery', 700000, 0, 1.1),
        (16, 'Private patient income', 'Corporate Services', 'income', 'income', 'recurrent', 'idea', null, 350000, 9, 1.0),
        (17, 'Car parking income review', 'Corporate Services', 'income', 'income', 'recurrent', 'on_hold', 'opportunity', 150000, 6, 1.0),
        (18, 'Digital dictation consolidation', 'Clinical Support Services', 'corporate', 'non_pay', 'recurrent', 'rejected', null, 120000, 6, 1.0)
      ) v(n, title, unit, category, savings_type, recurrence, stage, confidence, annual, start_offset, factor)
      order by n
    loop
      insert into public.efficiency_schemes (organisation_id, workspace_id, title, description, business_unit, category,
        savings_type, recurrence, executive_lead_id, scheme_lead_id, finance_lead_id, start_month,
        project_id, programme_id, stage, confidence, delivery_plan, full_year_effect,
        finance_validated_at, finance_validated_by, is_sample)
      values (p_org, v_ws, s.title, 'Sample CIP scheme.', s.unit, s.category, s.savings_type, s.recurrence,
        v_res, v_res, v_res, (v_fy_start + make_interval(months => s.start_offset))::date,
        case when s.n = 5 then v_theatres end, case when s.n in (5, 7) then v_prog_elective end,
        s.stage, s.confidence,
        case when s.stage in ('fully_developed', 'in_delivery', 'delivered') then 'Sample delivery plan: milestones, owners and measures agreed with the directorate.' end,
        case when s.recurrence <> 'non_recurrent' then s.annual end,
        case when s.stage in ('in_delivery', 'delivered') then now() - interval '30 days' end,
        case when s.stage in ('in_delivery', 'delivered') then v_uid end, true)
      returning id into v_scheme;
      v_schemes := v_schemes + 1;
      if s.n = 7 then
        v_daycase := v_scheme;
      end if;

      -- Plan (from the start month), actual (months before this one, delivering schemes) and
      -- forecast (the rest of the year, schemes off their plan).
      for m in 0 .. 11 loop
        v_month := (v_fy_start + make_interval(months => m))::date;
        continue when m < s.start_offset or s.stage in ('idea');
        v_plan := round(s.annual / 12.0, 0);
        v_rec := case s.recurrence when 'recurrent' then 1 when 'non_recurrent' then 0 else 0.7 end;
        insert into public.efficiency_values (organisation_id, workspace_id, scheme_id, month, kind, recurrent, non_recurrent)
        values (p_org, v_ws, v_scheme, v_month, 'plan', round(v_plan * v_rec, 0), round(v_plan * (1 - v_rec), 0));
        if s.stage in ('in_delivery', 'delivered') and v_month < v_this_month then
          insert into public.efficiency_values (organisation_id, workspace_id, scheme_id, month, kind, recurrent,
                                                non_recurrent, validated_at, validated_by)
          values (p_org, v_ws, v_scheme, v_month, 'actual', round(v_plan * s.factor * v_rec, 0),
                  round(v_plan * s.factor * (1 - v_rec), 0),
                  case when v_month < (v_this_month - interval '1 month') then now() end,
                  case when v_month < (v_this_month - interval '1 month') then v_uid end);
        elsif s.factor < 1 and v_month >= v_this_month then
          insert into public.efficiency_values (organisation_id, workspace_id, scheme_id, month, kind, recurrent, non_recurrent)
          values (p_org, v_ws, v_scheme, v_month, 'forecast', round(v_plan * s.factor * v_rec, 0),
                  round(v_plan * s.factor * (1 - v_rec), 0));
        end if;
      end loop;
    end loop;
    v_out := v_out || jsonb_build_object('efficiency_schemes', v_schemes);
  end if;

  -- Quality and equality impact assessments.
  if private.module_enabled(p_org, 'impact_assessment') then
    v_template := private.impact_assessment_template(p_org);
    insert into public.impact_assessments (organisation_id, workspace_id, entity_type, entity_id, project_id, title, summary,
      status, template, template_version, screening, equality, version, submitted_at, submitted_by, approved_at,
      review_date, is_sample)
    values (p_org, v_ws, 'project', v_theatres, v_theatres, 'QIA: Theatre productivity',
      'Sample assessment: six-four-two scheduling and session utilisation.', 'approved', v_template,
      coalesce((v_template ->> 'version')::integer, 1), private.nhs_sample_answers(v_template -> 'domains',
        jsonb_build_object('workforce', jsonb_build_object('impact', 'negative', 'consequence', 2, 'likelihood', 3,
          'note', 'Extra evening lists may affect staff wellbeing; rota changes agreed with staff side.'))),
      private.nhs_sample_answers(v_template -> 'equality'), 1, now() - interval '40 days', v_uid,
      now() - interval '30 days', v_today + 150, true)
    returning id into v_ia;
    v_gate := private.nhs_sample_gate(p_org, v_ws, v_theatres, 'impact_assessment', v_ia, 'impact_assessment',
      'QIA: Theatre productivity — sign-off 1',
      array(select jsonb_array_elements_text(v_template -> 'signoff')), true, v_uid, now() - interval '30 days');
    update public.impact_assessments set gate_id = v_gate where id = v_ia;

    insert into public.impact_assessments (organisation_id, workspace_id, entity_type, entity_id, project_id, title, summary,
      status, template, template_version, screening, equality, version, submitted_at, submitted_by, review_date, is_sample)
    values (p_org, v_ws, 'project', v_outpatients, v_outpatients, 'QIA: Outpatient transformation',
      'Sample assessment: patient-initiated follow-up and virtual clinics.', 'in_review', v_template,
      coalesce((v_template ->> 'version')::integer, 1), private.nhs_sample_answers(v_template -> 'domains',
        jsonb_build_object('patient_experience', jsonb_build_object('impact', 'negative', 'consequence', 2,
          'likelihood', 2, 'note', 'Some patients may prefer face-to-face appointments; choice is kept.'))),
      private.nhs_sample_answers(v_template -> 'equality', jsonb_build_object('age', jsonb_build_object(
        'impact', 'negative', 'evidence', 'Older patients are less likely to use video appointments.',
        'mitigation', 'Telephone and face-to-face options stay available.'))),
      1, now() - interval '6 days', v_uid, v_today + 180, true)
    returning id into v_ia;
    v_gate := private.nhs_sample_gate(p_org, v_ws, v_outpatients, 'impact_assessment', v_ia, 'impact_assessment',
      'QIA: Outpatient transformation — sign-off 1',
      array(select jsonb_array_elements_text(v_template -> 'signoff')), false, v_uid, null);
    update public.impact_assessments set gate_id = v_gate where id = v_ia;

    if v_daycase is not null then
      insert into public.impact_assessments (organisation_id, workspace_id, entity_type, entity_id, title, summary,
        template, template_version, screening, is_sample)
      values (p_org, v_ws, 'efficiency_scheme', v_daycase, 'QIA: Day case conversion',
        'Sample draft assessment for a CIP scheme.', v_template, coalesce((v_template ->> 'version')::integer, 1),
        private.nhs_sample_answers(v_template -> 'domains'), true);
    end if;
    v_out := v_out || jsonb_build_object('impact_assessments', 3);
  end if;

  -- Clinical safety: EPMA hazard log, CRMP approved, safety case awaiting CSO sign-off.
  if private.module_enabled(p_org, 'clinical_safety') then
    insert into public.project_clinical_safety (organisation_id, workspace_id, project_id, standard, acceptable_rating,
      go_live_milestone_id, notes, is_sample)
    values (p_org, v_ws, v_epma, 'dcb0160', private.clinical_safety_default_acceptable(p_org), v_golive,
      'Sample: the supplier''s DCB0129 safety case is held with the contract; this log covers local deployment.', true);
    for h in
      select * from (values
        (1, 'Wrong dose displayed after unit conversion', 'Dose units mapped incorrectly from the formulary', 'Prescriber sees a dose ten times too high or low', 'Overdose or underdose', 'Pharmacist verification of new prescriptions', 4, 3, 4, 1, 'mitigated', 'Formulary units locked; pharmacist check rule', 'verified'),
        (2, 'Alert fatigue hides important interaction warnings', 'Too many low-value alerts', 'Clinicians override alerts without reading them', 'Missed drug interaction', 'Alert tiering from the supplier', 3, 4, 3, 2, 'open', 'Review and switch off low-value alerts', 'in_progress'),
        (3, 'Downtime: prescriptions unavailable during an outage', 'Network or system outage', 'Medicines due are not visible to nurses', 'Missed or duplicated doses', 'Paper downtime charts kept on wards', 4, 2, 3, 1, 'mitigated', 'Read-only downtime report printed every four hours', 'implemented'),
        (4, 'Patient wristband not scanned at administration', 'Scanner unavailable or workaround', 'Medicine given to the wrong patient', 'Wrong patient harm', 'Two-person check for controlled drugs', 4, 2, null, null, 'open', 'Scanners on every drug trolley', 'planned'),
        (5, 'Supplier hazard: duplicate allergy records after migration', 'Legacy allergy data merged twice', 'Allergy list shows duplicates or omissions', 'Allergen given', 'Allergy reconciliation on admission', 5, 1, 4, 1, 'transferred', 'Supplier fix in release 4.2', 'verified')
      ) v(n, title, causes, effect, harm, existing, sev, lik, rsev, rlik, status, control, control_status)
      order by n
    loop
      insert into public.hazards (organisation_id, workspace_id, project_id, title, causes, effect, potential_harm,
        existing_controls, initial_severity, initial_likelihood, residual_severity, residual_likelihood, status,
        status_reason, owner_id, source, supplier_ref, raised_on, reviewed_on, is_sample)
      values (p_org, v_ws, v_epma, h.title, h.causes, h.effect, h.harm, h.existing, h.sev, h.lik, h.rsev, h.rlik,
        h.status, case when h.status = 'transferred' then 'Transferred to the supplier''s hazard log for the fix.' end,
        v_res, case when h.n = 5 then 'supplier' else 'internal' end, case when h.n = 5 then 'SUP-HAZ-031' end,
        v_today - 120 + h.n * 7, v_today - 14, true)
      returning id into v_hazard;
      insert into public.hazard_controls (organisation_id, workspace_id, project_id, hazard_id, description, owner_id,
                                          status, evidence, due_date, is_sample)
      values (p_org, v_ws, v_epma, v_hazard, h.control, v_res, h.control_status,
              case when h.control_status in ('implemented', 'verified') then 'Sample evidence: test script and sign-off record.' end,
              v_today + 30, true);
    end loop;

    insert into public.clinical_safety_documents (organisation_id, workspace_id, project_id, kind, title, summary, status,
      submitted_at, submitted_by, decided_at, is_sample)
    values (p_org, v_ws, v_epma, 'crmp', 'Clinical Risk Management Plan v1',
      'Sample CRMP: scope, roles (CSO, hazard owners), the clinical risk matrix, hazard workshops and review points.',
      'approved', now() - interval '90 days', v_uid, now() - interval '85 days', true)
    returning id into v_doc;
    v_gate := private.nhs_sample_gate(p_org, v_ws, v_epma, 'clinical_safety', v_doc, 'clinical_safety',
      'Clinical Risk Management Plan v1 — CSO sign-off', array['clinical_safety_officer'], true, v_uid,
      now() - interval '85 days');
    update public.clinical_safety_documents set gate_id = v_gate where id = v_doc;

    insert into public.clinical_safety_documents (organisation_id, workspace_id, project_id, kind, title, summary, status,
      submitted_at, submitted_by, hazard_snapshot, is_sample)
    values (p_org, v_ws, v_epma, 'safety_case', 'Clinical Safety Case Report v1',
      'Sample safety case for the pilot wards: hazards identified, controls in place and residual risk.',
      'in_review', now() - interval '3 days', v_uid, private.clinical_safety_hazard_snapshot(v_epma), true)
    returning id into v_doc;
    v_gate := private.nhs_sample_gate(p_org, v_ws, v_epma, 'clinical_safety', v_doc, 'clinical_safety',
      'Clinical Safety Case Report v1 — CSO sign-off', array['clinical_safety_officer'], false, v_uid, null);
    update public.clinical_safety_documents set gate_id = v_gate where id = v_doc;
    v_out := v_out || jsonb_build_object('hazards', 5);
  end if;

  -- Five Case Model: approved SOC, draft OBC.
  if private.module_enabled(p_org, 'five_case') then
    insert into public.business_cases (organisation_id, workspace_id, project_id, title, template_set)
    values (p_org, v_ws, v_outpatients, 'Outpatient transformation', 'five_case')
    returning id into v_case;
    -- Versions always start as drafts (business_case_version_rules); the SOC is then marked
    -- approved as decide_business_case would, so the OBC can follow it.
    insert into public.business_case_versions (organisation_id, workspace_id, business_case_id, version, stage,
      whole_life_cost, funding_requested, discount_rate, appraisal_years, price_base_year)
    values (p_org, v_ws, v_case, 1, 'soc', 4200000, 3800000, 3.5, 10, v_fy)
    returning id into v_version;
    update public.business_case_versions set status = 'approved', submitted_at = now() - interval '120 days',
      submitted_by = v_uid, decided_at = now() - interval '100 days', recorded_by = v_uid
     where id = v_version;
    insert into public.business_case_versions (organisation_id, workspace_id, business_case_id, version, stage,
      whole_life_cost, funding_requested, discount_rate, appraisal_years, price_base_year)
    values (p_org, v_ws, v_case, 2, 'obc', 3900000, 3500000, 3.5, 10, v_fy)
    returning id into v_version;
    insert into public.business_case_sections (organisation_id, workspace_id, version_id, template_id, key, title,
                                               is_required, content, sort_order)
    select p_org, v_ws, v_version, t.id, t.key, t.title, t.is_required,
      case t.key
        when 'fc_strategic_context' then 'Sample: outpatient waiting lists have grown 40% since 2019; the ICS elective recovery plan asks every trust to cut follow-ups by 25%.'
        when 'fc_case_for_change' then 'Sample: too many routine follow-ups add little clinical value and use capacity needed for new patients.'
        when 'fc_options_framework' then 'Sample: five options on the long list; three short-listed (do minimum, PIFU and advice and guidance, full digital outpatient model).'
        when 'fc_preferred_option' then 'Sample: the full digital outpatient model gives the highest net present social value.'
        when 'fc_affordability' then 'Sample: £3.5m over three years from the elective recovery fund and the trust''s capital programme.'
        when 'fc_delivery_arrangements' then 'Sample: delivered through the Elective recovery programme board, SRO the Chief Operating Officer.'
        else ''
      end, t.sort_order
    from public.business_case_templates t
    where t.organisation_id = p_org and t.set_key = 'five_case';
    insert into public.business_case_options (organisation_id, workspace_id, version_id, name, description, whole_life_cost,
                                              delivery_cost, is_preferred, sort_order, list_stage, optimism_bias_pct)
    values
      (p_org, v_ws, v_version, 'Do minimum', 'Business as usual with small booking changes.', 400000, 100000, false, 1, 'short', 10),
      (p_org, v_ws, v_version, 'PIFU and advice and guidance', 'Patient-initiated follow-up in five specialties.', 1800000, 1200000, false, 2, 'short', 20),
      (p_org, v_ws, v_version, 'Full digital outpatient model', 'PIFU, virtual clinics and remote monitoring trust-wide.', 3900000, 3100000, true, 3, 'short', 24);
    v_out := v_out || jsonb_build_object('business_case_id', v_case);
  end if;

  -- Board assurance: a Finance & Performance Committee, BAF risks and a draft committee pack.
  if private.module_enabled(p_org, 'assurance') or private.module_enabled(p_org, 'efficiency') then
    -- Re-seeding after Remove sample data restores the archived sample committee (names are unique).
    update public.forums f set archived_at = null
     where f.organisation_id = p_org and f.workspace_id is null and f.name = 'Finance & Performance Committee (sample)'
    returning f.id into v_forum;
    if v_forum is null then
      insert into public.forums (organisation_id, workspace_id, name, level, chair_resource_id, cadence, forum_type,
                                 description, scope_type, scope_entity_id)
      values (p_org, null, 'Finance & Performance Committee (sample)', 'organisation', v_res, 'monthly', 'committee',
        'Sample committee: the trust''s financial position, CIP delivery and performance.', 'portfolio', v_portfolio)
      returning id into v_forum;
    end if;
    update public.forums f set scope_entity_id = v_portfolio,
      default_template_id = (select t.id from public.report_templates t where t.organisation_id is null and t.name =
        case when private.module_enabled(p_org, 'assurance') and private.module_enabled(p_org, 'efficiency')
             then 'Finance & Performance Committee with efficiency programme'
             when private.module_enabled(p_org, 'efficiency') then 'Efficiency programme report'
             else 'Finance & Performance Committee' end limit 1)
     where f.id = v_forum;
  end if;

  if private.module_enabled(p_org, 'assurance') then
    select (private.assurance_matrix(p_org) ->> 'id')::uuid into v_matrix;
    for s in
      select * from (values
        (1, 'Failure to deliver the financial plan and CIP', 'If the trust can''t deliver its CIP and control agency spend, it will miss its financial plan and its ICS control total.', 4, 4, 3, 3, 'limited', 'CIP programme board monthly; agency spend controls; finance validation of every scheme.'),
        (2, 'Elective waiting times', 'If theatre and outpatient productivity don''t improve, patients will wait longer than the national standards.', 4, 3, 2, 3, 'reasonable', 'Elective recovery programme; weekly access meeting; validation of waiting lists.'),
        (3, 'Workforce supply in nursing and medicine', 'If vacancies stay high, safe staffing will depend on temporary staff.', 3, 4, 2, 3, 'reasonable', 'International recruitment; retention plan; rostering controls.'),
        (4, 'Digital resilience and clinical systems', 'If clinical systems fail or are unsafe, patient care and data security are at risk.', 3, 4, 2, 2, 'substantial', 'Clinical safety officer sign-off; downtime procedures; cyber assurance.')
      ) v(n, title, description, lik, con, tlik, tcon, rating, controls)
      order by n
    loop
      insert into public.strategic_risks (organisation_id, title, description, executive_lead_id, lead_forum_id, risk_matrix_id,
        risk_appetite, appetite_score, initial_likelihood, initial_consequence, current_likelihood, current_consequence,
        target_likelihood, target_consequence, key_controls, assurance_first_line, assurance_second_line,
        assurance_third_line, gaps_in_control, gaps_in_assurance, rating_scheme_id, assurance_rating, review_date, is_sample)
      values (p_org, s.title, s.description, v_res, v_forum, v_matrix,
        (select l.value from public.lookup_values l where l.organisation_id = p_org and l.list_key = 'risk_appetite'
          order by l.sort_order offset 1 limit 1), 8,
        least(s.lik + 1, 5), s.con, s.lik, s.con, s.tlik, s.tcon, s.controls,
        'Monthly directorate performance reviews.', 'Committee scrutiny of the integrated performance report.',
        'Internal audit review this year.', case when s.n = 1 then 'Recurrent CIP plans cover only 70% of the target.' end,
        case when s.n in (1, 3) then 'No independent assurance on forecast accuracy yet.' end,
        (select r.id from public.rating_schemes r where r.organisation_id is null and r.key = 'nhs_assurance'),
        s.rating, v_today + 30, true)
      returning id into v_risk;
      insert into public.strategic_risk_actions (organisation_id, strategic_risk_id, title, owner_id, due_date, status)
      values (p_org, v_risk, case s.n when 1 then 'Close the CIP gap with directorate recovery plans'
                                  when 2 then 'Deliver the theatre productivity programme'
                                  when 3 then 'Agree the nursing retention plan'
                                  else 'Complete the EPMA clinical safety case' end,
              v_res, v_today + 45, 'in_progress');
    end loop;
    v_out := v_out || jsonb_build_object('baf_risks', 4);
  end if;

  -- A draft committee pack from the committee's template (sample projects are pinned by people,
  -- never selected automatically; the BAF and CIP blocks cover the whole organisation).
  if v_forum is not null and (select f.default_template_id from public.forums f where f.id = v_forum) is not null then
    v_report := public.create_report(jsonb_build_object(
      'forum_id', v_forum,
      'template_id', (select f.default_template_id from public.forums f where f.id = v_forum),
      'title', 'Finance & Performance Committee: sample pack',
      'scope_type', 'portfolio', 'scope_entity_id', v_portfolio, 'as_at', v_today));
    v_out := v_out || jsonb_build_object('forum_id', v_forum, 'report_id', v_report);
  end if;

  return v_out;
end;
$$;
revoke execute on function public.seed_nhs_sample_data(uuid) from public, anon;
grant execute on function public.seed_nhs_sample_data(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. remove_sample_data: previous body (GL-9) plus the NHS sample records
-- ---------------------------------------------------------------------------------------------

create or replace function public.remove_sample_data(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_projects integer;
begin
  if v_uid is null then
    raise exception 'Sign in to remove sample data' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organisation_members m
                 where m.organisation_id = p_org and m.profile_id = v_uid and m.role = 'admin') then
    raise exception 'Only an organisation admin can remove sample data' using errcode = '42501';
  end if;

  update public.projects set archived_at = now()
   where organisation_id = p_org and is_sample and archived_at is null;
  get diagnostics v_projects = row_count;
  update public.programmes set archived_at = now()
   where organisation_id = p_org and is_sample and archived_at is null;
  update public.portfolios set archived_at = now()
   where organisation_id = p_org and is_sample and archived_at is null;
  update public.risks set status = 'closed', closed_at = now()
   where organisation_id = p_org and is_sample and status = 'open';
  update public.issues set status = 'closed', closed_at = now()
   where organisation_id = p_org and is_sample and status = 'open';
  update public.decisions set status = 'withdrawn'
   where organisation_id = p_org and is_sample and status = 'pending';
  update public.benefits set status = 'closed'
   where organisation_id = p_org and is_sample and status <> 'closed';

  -- NHS-8: sample schemes stop counting (rejected), sample BAF risks close, the sample committee is
  -- archived and the sample targets go (settings rows marked by the seeder). Impact assessments,
  -- hazards and safety documents follow their archived projects.
  update public.efficiency_schemes set stage = 'rejected'
   where organisation_id = p_org and is_sample and stage <> 'rejected';
  update public.strategic_risks set status = 'closed', closed_at = now()
   where organisation_id = p_org and is_sample and status = 'open';
  update public.forums set archived_at = now()
   where organisation_id = p_org and name = 'Finance & Performance Committee (sample)' and archived_at is null;
  delete from public.efficiency_targets
   where organisation_id = p_org and note = 'Sample target';

  return jsonb_build_object('projects_archived', v_projects);
end;
$$;
