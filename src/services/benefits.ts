// Benefits, read from and written to Supabase.
//
// One load returns everything the benefits screens use, as view models built from the database
// records (BenefitView, MeasureView, MeasurementView, …) with ISO dates and database ids:
//   - benefits embed their measures (with targets and measurements), project links, objective
//     links, reviews and handover. These are one-to-many with a single FK each, so PostgREST
//     embedding is unambiguous. People (owner, SRO, submitter, …) all point at resources through
//     several FKs, so names come from one parallel resources query instead.
//   - realisation, variance, overdue measurement and health come from v_benefit_realisation;
//     per-period fractions from v_benefit_period_values. Nothing here recomputes them.
import type {
  BenefitCategory,
  BenefitClassification,
  BenefitConfidence,
  BenefitStatus,
  BenefitType,
  Capability,
  Health,
  Outcome,
  StrategicObjective,
} from "@/data/types";
import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { listPeople, type Person } from "./hierarchy";
import { projectStateLabel, toHealth, type ProjectStateLabel } from "./labels";
import { ServiceError, unwrap } from "./service-error";
import { deleteRow, deleteRows, insertRow, insertRows, updateRow } from "./write";

type Enums = Database["public"]["Enums"];

const invert = <K extends string, V extends string>(map: Record<K, V>) =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key])) as Record<V, K>;

export type MeasureFrequency = "Monthly" | "Quarterly" | "Annually";
export type MeasurementStatus = "Submitted" | "Validated" | "Queried";
export type BenefitReviewType = "Scheduled review" | "Post-implementation review";

export const benefitStatusLabel: Record<Enums["benefit_status"], BenefitStatus> = {
  identified: "Identified",
  validated: "Validated",
  planned: "Planned",
  in_realisation: "In realisation",
  realised: "Realised",
  partially_realised: "Partially realised",
  not_realised: "Not realised",
  closed: "Closed",
};
export const benefitStatusValue = invert(benefitStatusLabel);
export const classificationLabel: Record<Enums["benefit_classification"], BenefitClassification> = {
  cash_releasing: "Cash-releasing",
  non_cash_releasing: "Non-cash-releasing",
  qualitative: "Qualitative",
  societal: "Societal",
};
export const classificationValue = invert(classificationLabel);
export const confidenceLabel: Record<Enums["confidence"], BenefitConfidence> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};
export const confidenceValue = invert(confidenceLabel);
export const frequencyLabel: Record<Enums["measure_frequency"], MeasureFrequency> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  annually: "Annually",
};
export const frequencyValue = invert(frequencyLabel);
export const measurementStatusLabel: Record<Enums["measurement_status"], MeasurementStatus> = {
  submitted: "Submitted",
  validated: "Validated",
  queried: "Queried",
};
const reviewTypeLabel: Record<Enums["benefit_review_type"], BenefitReviewType> = {
  scheduled: "Scheduled review",
  post_implementation: "Post-implementation review",
};

export interface BenefitPeriod {
  id: string;
  /** Label, e.g. "Q1 Aug–Oct 2026" (the key measures and records use). */
  period: string;
  start: string;
  end: string;
}

export interface BenefitRealisation {
  realised: number;
  percent: number;
  expectedFraction: number;
  achievedFraction: number;
  variancePercent: number;
  behindProfile: boolean;
  measurementOverdue: boolean;
  nextMeasurementDue: string | null;
  lifecycleValid: boolean;
  attributionTotal: number;
  attributionWarning: boolean;
  health: Health;
}

export interface PeriodValue {
  periodId: string;
  period: string;
  index: number;
  plannedFraction: number;
  actualFraction: number | undefined;
}

/** A submitted measurement (benefit_measurements). */
export interface MeasurementView {
  id: string;
  period: string;
  actualValue: number;
  evidence: string;
  notes: string;
  submittedBy: string;
  submittedDate?: string;
  validatedBy?: string;
  validatedDate?: string;
  queryNote?: string;
  status: MeasurementStatus;
  periodId: string;
  updatedAt: string;
}
/** A benefit measure (benefit_measures) with its targets and measurements. */
export interface MeasureView {
  id: string;
  name: string;
  unit: string;
  measurementMethod: string;
  dataSource: string;
  frequency: MeasureFrequency;
  dataProvider: string;
  baselineValue: number;
  baselineDate: string;
  targetProfile: Array<{ periodId: string; period: string; value: number }>;
  nextDue: string;
  records: MeasurementView[];
  /** NHS-2: notional £ per unit (non-cash), null when not set. */
  notionalUnitValue: number | null;
  updatedAt: string;
}
export interface BenefitReviewView {
  id: string;
  date: string;
  type: BenefitReviewType;
  findings: string;
  lessonsLearned: string;
  reviewer: string;
}
export interface BenefitHandoverView {
  bauOwner: string;
  bauService: string;
  frequency: MeasureFrequency;
  nextReviewDate: string;
  postImplementationReviewDate: string;
  confirmedBy: string;
  confirmedDate: string;
}

/** A benefit as the screens use it: the database record, resolved names and view results. */
export interface BenefitView {
  id: string;
  reference: string;
  title: string;
  description: string;
  type: BenefitType;
  classification: BenefitClassification;
  category: BenefitCategory;
  beneficiaries: string[];
  owner: string;
  sro: string;
  strategicObjectiveIds: string[];
  enablingProjects: Array<{ projectId: string; attribution: number }>;
  status: BenefitStatus;
  confidence: BenefitConfidence;
  eligibilityConfirmed: boolean;
  eligibilityConfirmedBy?: string;
  eligibilityConfirmedDate?: string;
  plannedTotalValue: number;
  dependencies: string[];
  reviews: BenefitReviewView[];
  handover?: BenefitHandoverView;
  measures: MeasureView[];
  workspaceId: string;
  portfolioId: string;
  programmeId: string | null;
  ownerId: string | null;
  sroId: string | null;
  categoryId: string | null;
  realisation: BenefitRealisation;
  periodValues: PeriodValue[];
  updatedAt: string;
  handoverUpdatedAt: string | null;
}

export interface BenefitProjectRef {
  id: string;
  code: string;
  name: string;
  programmeId: string | null;
  portfolioId: string | null;
  state: ProjectStateLabel;
  managerName: string;
  budget: number;
  forecast: number;
  phaseIndex: number;
}

export interface BenefitsData {
  benefits: BenefitView[];
  periods: BenefitPeriod[];
  objectives: StrategicObjective[];
  projects: BenefitProjectRef[];
  programmes: Array<{ id: string; name: string; portfolioId: string }>;
  capabilities: Capability[];
  outcomes: Outcome[];
  maps: Array<{ id: string; programmeId: string; name: string; description: string }>;
  people: Person[];
  categories: Array<{ id: string; label: string; value: string }>;
}

const BENEFIT_SELECT = `
  id, ref, workspace_id, portfolio_id, programme_id, title, description, type, classification,
  beneficiaries, status, confidence, eligibility_confirmed, eligibility_confirmed_date,
  planned_total_value, dependency_notes, owner_id, sro_id, eligibility_confirmed_by_id,
  category_id, updated_at,
  benefit_measures(
    id, name, unit, measurement_method, data_source, frequency, data_provider, baseline_value,
    baseline_date, next_due_date, sort_order, notional_unit_value, updated_at,
    benefit_measure_targets(period_id, value),
    benefit_measurements(
      id, period_id, actual_value, evidence, notes, submitted_by_id, submitted_date,
      validated_by_id, validated_date, query_note, status, created_at, updated_at
    )
  ),
  benefit_projects(project_id, attribution_percent),
  benefit_objectives(strategic_objective_id),
  benefit_reviews(id, review_date, type, findings, lessons_learned, reviewer_id),
  benefit_handovers(bau_owner_id, bau_service, frequency, next_review_date,
    post_implementation_review_date, confirmed_by_id, confirmed_date, updated_at)
`;

export async function loadBenefits(orgId: string): Promise<BenefitsData> {
  const [
    benefits,
    realisation,
    periodValues,
    periods,
    objectives,
    projects,
    programmes,
    capabilities,
    outcomes,
    maps,
    categories,
    people,
  ] = await Promise.all([
    supabase.from("benefits").select(BENEFIT_SELECT).eq("organisation_id", orgId).order("ref"),
    supabase
      .from("v_benefit_realisation")
      .select(
        "benefit_id, realised_value, realised_percent, expected_fraction, achieved_fraction, variance_percent, behind_profile, measurement_overdue, next_measurement_due, lifecycle_valid, attribution_total, attribution_warning, health",
      )
      .eq("organisation_id", orgId),
    supabase
      .from("v_benefit_period_values")
      .select("benefit_id, period_id, period_label, idx, planned_fraction, actual_fraction")
      .eq("organisation_id", orgId)
      .order("idx"),
    supabase
      .from("benefit_periods")
      .select("id, label, start_date, finish_date")
      .eq("organisation_id", orgId)
      .order("start_date"),
    supabase
      .from("strategic_objectives")
      .select("id, portfolio_id, title, description, owner_id")
      .eq("organisation_id", orgId)
      .order("title"),
    supabase
      .from("v_projects")
      .select(
        "id, code, name, programme_id, effective_portfolio_id, state, manager_id, budget, forecast, phase_index",
      )
      .eq("organisation_id", orgId)
      .order("name"),
    supabase
      .from("programmes")
      .select("id, name, portfolio_id")
      .eq("organisation_id", orgId)
      .is("archived_at", null)
      .order("name"),
    // Capabilities and outcomes embed their link tables (single FK each).
    supabase
      .from("capabilities")
      .select("id, programme_id, title, description, owner_id, capability_projects(project_id)")
      .eq("organisation_id", orgId)
      .order("title"),
    supabase
      .from("outcomes")
      .select(
        "id, programme_id, title, description, owner_id, outcome_capabilities(capability_id), outcome_benefits(benefit_id)",
      )
      .eq("organisation_id", orgId)
      .order("title"),
    supabase
      .from("benefit_maps")
      .select("id, programme_id, name, description")
      .eq("organisation_id", orgId)
      .order("name"),
    supabase
      .from("lookup_values")
      .select("id, label, value")
      .eq("organisation_id", orgId)
      .eq("list_key", "benefit_category")
      .order("sort_order"),
    listPeople(orgId),
  ]);

  const names = new Map(people.map((person) => [person.id, person.name]));
  const nameOf = (id: string | null | undefined) => (id && names.get(id)) || "";
  const periodRows = unwrap(periods, "Loading benefit periods").map((row): BenefitPeriod => ({
    id: row.id,
    period: row.label,
    start: row.start_date,
    end: row.finish_date,
  }));
  const periodLabel = new Map(periodRows.map((row) => [row.id, row.period]));
  const categoryRows = unwrap(categories, "Loading benefit categories");
  const categoryLabel = new Map(categoryRows.map((row) => [row.id, row.label]));
  const realisationById = new Map(
    unwrap(realisation, "Loading benefit realisation").map((row) => [row.benefit_id, row]),
  );
  const valuesById = new Map<string, PeriodValue[]>();
  for (const row of unwrap(periodValues, "Loading benefit profiles")) {
    const list = valuesById.get(row.benefit_id ?? "") ?? [];
    list.push({
      periodId: row.period_id ?? "",
      period: row.period_label ?? "",
      index: row.idx ?? list.length,
      plannedFraction: Number(row.planned_fraction ?? 0),
      actualFraction:
        row.actual_fraction === null || row.actual_fraction === undefined
          ? undefined
          : Number(row.actual_fraction),
    });
    valuesById.set(row.benefit_id ?? "", list);
  }
  const projectRows = unwrap(projects, "Loading projects").map((row): BenefitProjectRef => ({
    id: row.id ?? "",
    code: row.code ?? "",
    name: row.name ?? "",
    programmeId: row.programme_id,
    portfolioId: row.effective_portfolio_id,
    state: projectStateLabel[row.state ?? "proposed"],
    managerName: nameOf(row.manager_id) || "Unassigned",
    budget: Number(row.budget ?? 0),
    forecast: Number(row.forecast ?? 0),
    phaseIndex: row.phase_index ?? 0,
  }));

  const views = unwrap(benefits, "Loading benefits").map((row): BenefitView => {
    const r = realisationById.get(row.id);
    // benefit_handovers is keyed by benefit_id but its FK is composite, so it embeds as a list.
    const handoverRow = row.benefit_handovers?.[0];
    return {
      id: row.id,
      reference: row.ref,
      title: row.title,
      description: row.description ?? "",
      type: row.type === "disbenefit" ? "Disbenefit" : "Benefit",
      classification: classificationLabel[row.classification],
      category: (categoryLabel.get(row.category_id ?? "") ?? "Efficiency") as BenefitCategory,
      beneficiaries: row.beneficiaries ?? [],
      owner: nameOf(row.owner_id),
      sro: nameOf(row.sro_id),
      strategicObjectiveIds: (row.benefit_objectives ?? []).map(
        (link) => link.strategic_objective_id,
      ),
      enablingProjects: (row.benefit_projects ?? []).map((link) => ({
        projectId: link.project_id,
        attribution: Number(link.attribution_percent),
      })),
      status: benefitStatusLabel[row.status],
      confidence: confidenceLabel[row.confidence],
      eligibilityConfirmed: row.eligibility_confirmed,
      ...(row.eligibility_confirmed_by_id && {
        eligibilityConfirmedBy: nameOf(row.eligibility_confirmed_by_id),
      }),
      ...(row.eligibility_confirmed_date && {
        eligibilityConfirmedDate: row.eligibility_confirmed_date,
      }),
      plannedTotalValue: Number(row.planned_total_value),
      dependencies: row.dependency_notes ?? [],
      measures: [...(row.benefit_measures ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((measure): MeasureView => ({
          id: measure.id,
          name: measure.name,
          unit: measure.unit ?? "",
          measurementMethod: measure.measurement_method ?? "",
          dataSource: measure.data_source ?? "",
          frequency: frequencyLabel[measure.frequency],
          dataProvider: measure.data_provider ?? "",
          baselineValue: Number(measure.baseline_value ?? 0),
          baselineDate: measure.baseline_date ?? "",
          nextDue: measure.next_due_date ?? "",
          notionalUnitValue:
            measure.notional_unit_value === null ? null : Number(measure.notional_unit_value),
          updatedAt: measure.updated_at,
          targetProfile: (measure.benefit_measure_targets ?? [])
            .map((target) => ({
              periodId: target.period_id,
              period: periodLabel.get(target.period_id) ?? "",
              value: Number(target.value),
            }))
            .sort(
              (a, b) =>
                periodRows.findIndex((item) => item.period === a.period) -
                periodRows.findIndex((item) => item.period === b.period),
            ),
          records: (measure.benefit_measurements ?? [])
            .map((record): MeasurementView => ({
              id: record.id,
              periodId: record.period_id,
              period: periodLabel.get(record.period_id) ?? "",
              actualValue: Number(record.actual_value),
              evidence: record.evidence ?? "",
              notes: record.notes ?? "",
              submittedBy: nameOf(record.submitted_by_id) || "Unknown",
              ...(record.submitted_date && { submittedDate: record.submitted_date }),
              ...(record.validated_by_id && { validatedBy: nameOf(record.validated_by_id) }),
              ...(record.validated_date && { validatedDate: record.validated_date }),
              ...(record.query_note && { queryNote: record.query_note }),
              status: measurementStatusLabel[record.status],
              updatedAt: record.updated_at,
            }))
            .sort((a, b) => (a.submittedDate ?? "").localeCompare(b.submittedDate ?? "")),
        })),
      reviews: (row.benefit_reviews ?? [])
        .map((review): BenefitReviewView => ({
          id: review.id,
          date: review.review_date,
          type: reviewTypeLabel[review.type],
          findings: review.findings ?? "",
          lessonsLearned: review.lessons_learned ?? "",
          reviewer: nameOf(review.reviewer_id),
        }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      ...(handoverRow && {
        handover: {
          bauOwner: nameOf(handoverRow.bau_owner_id),
          bauService: handoverRow.bau_service ?? "",
          frequency: frequencyLabel[handoverRow.frequency],
          nextReviewDate: handoverRow.next_review_date ?? "",
          postImplementationReviewDate: handoverRow.post_implementation_review_date ?? "",
          confirmedBy: nameOf(handoverRow.confirmed_by_id),
          confirmedDate: handoverRow.confirmed_date ?? "",
        } satisfies BenefitHandoverView,
      }),
      workspaceId: row.workspace_id,
      portfolioId: row.portfolio_id,
      programmeId: row.programme_id,
      ownerId: row.owner_id,
      sroId: row.sro_id,
      categoryId: row.category_id,
      realisation: {
        realised: Number(r?.realised_value ?? 0),
        percent: Number(r?.realised_percent ?? 0),
        expectedFraction: Number(r?.expected_fraction ?? 0),
        achievedFraction: Number(r?.achieved_fraction ?? 0),
        variancePercent: Number(r?.variance_percent ?? 0),
        behindProfile: r?.behind_profile ?? false,
        measurementOverdue: r?.measurement_overdue ?? false,
        nextMeasurementDue: r?.next_measurement_due ?? null,
        lifecycleValid: r?.lifecycle_valid ?? true,
        attributionTotal: Number(r?.attribution_total ?? 0),
        attributionWarning: r?.attribution_warning ?? false,
        health: toHealth(r?.health),
      },
      periodValues: valuesById.get(row.id) ?? [],
      updatedAt: row.updated_at,
      handoverUpdatedAt: handoverRow?.updated_at ?? null,
    };
  });

  return {
    benefits: views,
    periods: periodRows,
    objectives: unwrap(objectives, "Loading strategic objectives").map((row) => ({
      id: row.id,
      portfolioId: row.portfolio_id,
      title: row.title,
      description: row.description ?? "",
      owner: nameOf(row.owner_id),
    })),
    projects: projectRows,
    programmes: unwrap(programmes, "Loading programmes").map((row) => ({
      id: row.id,
      name: row.name,
      portfolioId: row.portfolio_id,
    })),
    capabilities: unwrap(capabilities, "Loading capabilities").map((row) => ({
      id: row.id,
      programmeId: row.programme_id,
      title: row.title,
      description: row.description ?? "",
      owner: nameOf(row.owner_id),
      projectIds: (row.capability_projects ?? []).map((link) => link.project_id),
    })),
    outcomes: unwrap(outcomes, "Loading outcomes").map((row) => ({
      id: row.id,
      programmeId: row.programme_id,
      title: row.title,
      description: row.description ?? "",
      owner: nameOf(row.owner_id),
      capabilityIds: (row.outcome_capabilities ?? []).map((link) => link.capability_id),
      benefitIds: (row.outcome_benefits ?? []).map((link) => link.benefit_id),
    })),
    maps: unwrap(maps, "Loading benefit maps").map((row) => ({
      id: row.id,
      programmeId: row.programme_id,
      name: row.name,
      description: row.description ?? "",
    })),
    people,
    categories: categoryRows,
  };
}

// ---- Writes -------------------------------------------------------------------------------

/** The period a date falls in, or the last period that has started. */
export interface MeasurementDueItem {
  measureId: string;
  measureName: string;
  benefitReference: string;
  nextDue: string;
}

/**
 * Measures with a next-due date on benefits the given person owns: what the notification feed
 * needs, without loading the whole benefits set (and v_benefit_realisation) on every page.
 */
export async function loadMeasurementsDue(
  orgId: string,
  ownerId: string,
): Promise<MeasurementDueItem[]> {
  const rows = unwrap(
    await supabase
      .from("benefit_measures")
      .select("id, name, next_due_date, benefits!inner(ref, owner_id)")
      .eq("organisation_id", orgId)
      .eq("benefits.owner_id", ownerId)
      .not("next_due_date", "is", null),
    "Loading measurements due",
  );
  return rows.map((row) => ({
    measureId: row.id,
    measureName: row.name,
    benefitReference: row.benefits.ref,
    nextDue: row.next_due_date ?? "",
  }));
}

/**
 * NHS-2: a measure's unit (a preset from Settings › Lists › Measure units, or free text) and its
 * optional notional £ value per unit. Contributors (RLS); the value can't be negative (database).
 */
export async function updateMeasureUnit(
  id: string,
  input: { unit: string; notionalUnitValue: number | null },
  lastSeen?: string | null,
) {
  if (input.notionalUnitValue !== null && !(input.notionalUnitValue >= 0))
    throw new ServiceError(
      "invalid",
      "Enter the notional value as zero or more, or leave it blank.",
    );
  return updateRow(
    "benefit_measures",
    id,
    { unit: input.unit.trim() || null, notional_unit_value: input.notionalUnitValue },
    { context: "Saving the measure", lastSeen },
  );
}

export interface MeasureInput {
  name: string;
  unit: string;
  baselineValue: number;
  baselineDate: string;
  frequency: MeasureFrequency;
  nextDue: string;
  measurementMethod: string;
  dataSource: string;
  dataProvider: string;
  /** From readTargets (lib/measure-targets.ts): none after the final target. */
  targets: { periodId: string; value: number }[];
}

function measureFields(input: MeasureInput) {
  if (!input.name.trim()) throw new ServiceError("invalid", "Give the measure a name.");
  if (!Number.isFinite(input.baselineValue))
    throw new ServiceError("invalid", "Enter the baseline as a number.");
  if (!input.targets.length)
    throw new ServiceError("invalid", "A measure needs a target to measure progress against.");
  return {
    name: input.name.trim(),
    unit: input.unit.trim() || null,
    baseline_value: input.baselineValue,
    baseline_date: input.baselineDate || null,
    frequency: frequencyValue[input.frequency],
    next_due_date: input.nextDue || null,
    measurement_method: input.measurementMethod.trim() || null,
    data_source: input.dataSource.trim() || null,
    data_provider: input.dataProvider.trim() || null,
  };
}

/** Add a measure with its target for each period. Contributors (RLS). */
export async function createMeasure(benefit: BenefitView, input: MeasureInput) {
  const written = await insertRow(
    "benefit_measures",
    {
      ...measureFields(input),
      benefit_id: benefit.id,
      // After the others: the first measure is the one realisation is worked out from.
      sort_order: benefit.measures.length + 1,
    },
    "Adding the measure",
  );
  await insertRows(
    "benefit_measure_targets",
    input.targets.map((target) => ({
      measure_id: written.id,
      period_id: target.periodId,
      value: target.value,
    })),
    "Saving the targets",
  );
  return written;
}

/** Save a measure and the targets that were added, changed or cleared. */
export async function updateMeasure(measure: MeasureView, input: MeasureInput) {
  const written = await updateRow("benefit_measures", measure.id, measureFields(input), {
    context: "Saving the measure",
    lastSeen: measure.updatedAt,
  });
  const before = new Map(measure.targetProfile.map((target) => [target.periodId, target.value]));
  for (const target of input.targets)
    if (before.has(target.periodId) && before.get(target.periodId) !== target.value)
      await updateRow(
        "benefit_measure_targets",
        { measure_id: measure.id, period_id: target.periodId },
        { value: target.value },
        { context: "Saving the targets" },
      );
  await insertRows(
    "benefit_measure_targets",
    input.targets
      .filter((target) => !before.has(target.periodId))
      .map((target) => ({
        measure_id: measure.id,
        period_id: target.periodId,
        value: target.value,
      })),
    "Saving the targets",
  );
  const kept = new Set(input.targets.map((target) => target.periodId));
  for (const periodId of before.keys())
    if (!kept.has(periodId))
      await deleteRow(
        "benefit_measure_targets",
        { measure_id: measure.id, period_id: periodId },
        "Saving the targets",
      );
  return written;
}

export interface ReviewInput {
  type: BenefitReviewType;
  date: string;
  reviewerId: string | null;
  findings: string;
  lessonsLearned: string;
}

/** Record a review of a benefit. Contributors (RLS). */
export async function createBenefitReview(benefitId: string, input: ReviewInput) {
  if (!input.date) throw new ServiceError("invalid", "Enter the date of the review.");
  if (!input.findings.trim()) throw new ServiceError("invalid", "Say what the review found.");
  return insertRow(
    "benefit_reviews",
    {
      benefit_id: benefitId,
      type: invert(reviewTypeLabel)[input.type],
      review_date: input.date,
      reviewer_id: input.reviewerId,
      findings: input.findings.trim(),
      lessons_learned: input.lessonsLearned.trim() || null,
    },
    "Adding the review",
  );
}

export function periodFor(periods: BenefitPeriod[], isoDate: string): BenefitPeriod | undefined {
  return (
    periods.find((period) => period.start <= isoDate && period.end >= isoDate) ??
    [...periods].reverse().find((period) => period.start <= isoDate)
  );
}

export interface MeasurementInput {
  measureId: string;
  periodId: string;
  actualValue: number;
  notes: string;
  evidence: string;
  submittedById: string | null;
  submittedDate: string;
}

/** Contributors submit; the record joins the PMO validation queue. */
export async function submitMeasurement(input: MeasurementInput) {
  if (!Number.isFinite(input.actualValue))
    throw new ServiceError("invalid", "Enter the actual value as a number.");
  return insertRow(
    "benefit_measurements",
    {
      measure_id: input.measureId,
      period_id: input.periodId,
      actual_value: input.actualValue,
      notes: input.notes.trim() || null,
      evidence: input.evidence.trim() || null,
      submitted_by_id: input.submittedById,
      submitted_date: input.submittedDate,
      status: "submitted",
    },
    "Submitting the measurement",
  );
}

/** PMO only (trigger): validate or query a submitted record. */
export async function reviewMeasurement(input: {
  id: string;
  decision: "Validated" | "Queried";
  queryNote?: string;
  reviewerId: string | null;
  today: string;
  lastSeen: string;
}) {
  if (input.decision === "Queried" && !input.queryNote?.trim())
    throw new ServiceError("invalid", "Say what needs checking before querying the record.");
  return updateRow(
    "benefit_measurements",
    input.id,
    input.decision === "Validated"
      ? {
          status: "validated",
          validated_by_id: input.reviewerId,
          validated_date: input.today,
          query_note: null,
        }
      : { status: "queried", query_note: input.queryNote?.trim() ?? null },
    {
      context: input.decision === "Validated" ? "Validating the record" : "Querying the record",
      lastSeen: input.lastSeen,
    },
  );
}

export interface HandoverInput {
  benefitId: string;
  bauOwnerId: string | null;
  bauService: string;
  frequency: MeasureFrequency;
  nextReviewDate: string | null;
  postImplementationReviewDate: string | null;
  confirmedById: string | null;
  confirmedDate: string;
  lastSeen: string | null;
}

/** One handover row per benefit: insert the first time, update after that. */
export async function saveHandover(input: HandoverInput) {
  const fields = {
    bau_owner_id: input.bauOwnerId,
    bau_service: input.bauService.trim() || null,
    frequency: frequencyValue[input.frequency],
    next_review_date: input.nextReviewDate,
    post_implementation_review_date: input.postImplementationReviewDate,
    confirmed_by_id: input.confirmedById,
    confirmed_date: input.confirmedDate,
  };
  if (input.lastSeen)
    return updateRow("benefit_handovers", input.benefitId, fields, {
      context: "Saving the handover",
      lastSeen: input.lastSeen,
    });
  return insertRow(
    "benefit_handovers",
    { ...fields, benefit_id: input.benefitId },
    "Saving the handover",
  );
}

export interface BenefitInput {
  title?: string;
  type?: BenefitType;
  status?: BenefitStatus;
  confidence?: BenefitConfidence;
  classification?: BenefitClassification;
  ownerId?: string | null;
  plannedTotalValue?: number;
  /** NHS-2: a benefit_category lookup id. */
  categoryId?: string;
}

/** Register edits by id (the board's column → field mapping lives in lib/benefit-board-data.ts). */
export async function updateBenefit(id: string, input: BenefitInput, lastSeen?: string | null) {
  const fields = {
    ...(input.title !== undefined && { title: input.title.trim() }),
    ...(input.type !== undefined && {
      type: input.type === "Disbenefit" ? ("disbenefit" as const) : ("benefit" as const),
    }),
    ...(input.status !== undefined && { status: benefitStatusValue[input.status] }),
    ...(input.confidence !== undefined && { confidence: confidenceValue[input.confidence] }),
    ...(input.classification !== undefined && {
      classification: classificationValue[input.classification],
    }),
    ...(input.ownerId !== undefined && { owner_id: input.ownerId }),
    ...(input.categoryId !== undefined && { category_id: input.categoryId }),
    ...(input.plannedTotalValue !== undefined && { planned_total_value: input.plannedTotalValue }),
  };
  if (!Object.keys(fields).length) return;
  return updateRow("benefits", id, fields, { context: "Saving the benefit", lastSeen });
}

export async function createBenefit(input: {
  title: string;
  portfolioId: string;
  programmeId?: string | null;
  ownerId?: string | null;
  projectIds?: string[];
  categoryId: string;
  classification: BenefitClassification;
  type?: BenefitType;
  status?: BenefitStatus;
  confidence?: BenefitConfidence;
  plannedTotalValue?: number;
}) {
  if (!input.title.trim()) throw new ServiceError("invalid", "Give the benefit a title.");
  const written = await insertRow(
    "benefits",
    {
      title: input.title.trim(),
      portfolio_id: input.portfolioId,
      programme_id: input.programmeId ?? null,
      owner_id: input.ownerId ?? null,
      category_id: input.categoryId,
      classification: classificationValue[input.classification],
      ...(input.type && {
        type: input.type === "Disbenefit" ? ("disbenefit" as const) : ("benefit" as const),
      }),
      ...(input.status && { status: benefitStatusValue[input.status] }),
      ...(input.confidence && { confidence: confidenceValue[input.confidence] }),
      ...(input.plannedTotalValue !== undefined && {
        planned_total_value: input.plannedTotalValue,
      }),
    },
    "Adding the benefit",
  );
  if (input.projectIds?.length)
    await insertRows(
      "benefit_projects",
      input.projectIds.map((projectId) => ({
        benefit_id: written.id,
        project_id: projectId,
        attribution_percent: 100,
      })),
      "Linking the benefit to its projects",
    );
  return written;
}

/** Managers only (RLS). Measures, links and records cascade; the audit log keeps the row. */
export async function deleteBenefits(ids: string[]) {
  await deleteRows("benefits", ids, "Deleting benefits");
}
