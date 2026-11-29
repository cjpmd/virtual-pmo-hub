// Clinical safety (NHS-6, docs/nhs-module-plan.md): DCB0129 / DCB0160 hazard log, safety documents
// and CSO sign-off. Labels and pure helpers shared by the services, screens, exports and tests.
// Migration 20261129204000_nhs_6_clinical_safety holds the rules; matrixScore / matrixBand mirror
// private.matrix_score / private.matrix_band so the form can preview a rating before saving.

export const HAZARD_STATUSES = ["open", "mitigated", "transferred", "closed"] as const;
export type HazardStatus = (typeof HAZARD_STATUSES)[number];
export const HAZARD_STATUS_LABELS: Record<HazardStatus, string> = {
  open: "Open",
  mitigated: "Mitigated",
  transferred: "Transferred",
  closed: "Closed",
};
/** Open and mitigated hazards count towards the go-live gate; the others need a reason. */
export const LIVE_HAZARD_STATUSES: readonly HazardStatus[] = ["open", "mitigated"];

export const CONTROL_STATUSES = [
  "planned",
  "in_progress",
  "implemented",
  "verified",
  "not_implemented",
] as const;
export type ControlStatus = (typeof CONTROL_STATUSES)[number];
export const CONTROL_STATUS_LABELS: Record<ControlStatus, string> = {
  planned: "Planned",
  in_progress: "In progress",
  implemented: "Implemented",
  verified: "Verified",
  not_implemented: "Not implemented",
};

export const SAFETY_STANDARDS = ["dcb0129", "dcb0160", "both"] as const;
export type SafetyStandard = (typeof SAFETY_STANDARDS)[number];
export const SAFETY_STANDARD_LABELS: Record<SafetyStandard, string> = {
  dcb0129: "DCB0129 (manufacturer)",
  dcb0160: "DCB0160 (deploying organisation)",
  both: "DCB0129 and DCB0160",
};

export const DOCUMENT_KINDS = ["crmp", "safety_case", "hazard_log"] as const;
export type SafetyDocumentKind = (typeof DOCUMENT_KINDS)[number];
export const DOCUMENT_KIND_LABELS: Record<SafetyDocumentKind, string> = {
  crmp: "Clinical Risk Management Plan",
  safety_case: "Clinical Safety Case Report",
  hazard_log: "Hazard Log",
};

export const DOCUMENT_STATUSES = [
  "draft",
  "in_review",
  "approved",
  "rejected",
  "superseded",
] as const;
export type SafetyDocumentStatus = (typeof DOCUMENT_STATUSES)[number];
export const DOCUMENT_STATUS_LABELS: Record<SafetyDocumentStatus, string> = {
  draft: "Draft",
  in_review: "Awaiting CSO sign-off",
  approved: "Approved",
  rejected: "Rejected",
  superseded: "Superseded",
};
export const EDITABLE_DOCUMENT_STATUSES: readonly SafetyDocumentStatus[] = ["draft", "rejected"];

export const PATIENT_DATA_HINT = "Do not enter patient-identifiable information.";
export const DEFAULT_ACCEPTABLE_RATING = 3;
export const DEFAULT_MATRIX_KEY = "dcb_clinical";

export interface MatrixLevel {
  value: number;
  label: string;
}
export interface MatrixBand {
  min: number;
  max: number;
  key: string;
  label: string;
  colour: string;
}
/** A risk_matrices row as the clinical screens use it. Severity = the consequence levels. */
export interface ClinicalMatrix {
  id: string;
  key: string;
  name: string;
  likelihood: MatrixLevel[];
  severity: MatrixLevel[];
  scoreMethod: "product" | "lookup";
  /** [likelihood - 1][severity - 1] → rating, when scoreMethod is lookup. */
  lookup: number[][] | null;
  bands: MatrixBand[];
}

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** A stored risk_matrices row read safely. Pure. */
export function toClinicalMatrix(row: {
  id: string;
  key: string;
  name: string;
  likelihood_levels: unknown;
  consequence_levels: unknown;
  score_method: string;
  score_lookup: unknown;
  bands: unknown;
}): ClinicalMatrix {
  const levels = (value: unknown) =>
    asArray(value).map((raw, index) => {
      const level = asRecord(raw);
      return {
        value: typeof level["value"] === "number" ? level["value"] : index + 1,
        label: typeof level["label"] === "string" ? level["label"] : String(index + 1),
      };
    });
  const lookup = asArray(row.score_lookup).map((line) =>
    asArray(line).map((cell) => (typeof cell === "number" ? cell : Number(cell) || 0)),
  );
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    likelihood: levels(row.likelihood_levels),
    severity: levels(row.consequence_levels),
    scoreMethod: row.score_method === "lookup" ? "lookup" : "product",
    lookup: row.score_method === "lookup" ? lookup : null,
    bands: asArray(row.bands).map((raw) => {
      const band = asRecord(raw);
      return {
        min: Number(band["min"]) || 0,
        max: Number(band["max"]) || 0,
        key: String(band["key"] ?? ""),
        label: String(band["label"] ?? ""),
        colour: typeof band["colour"] === "string" ? band["colour"] : "#6b7280",
      };
    }),
  };
}

/** Mirrors private.matrix_score: lookup[likelihood-1][severity-1], else the product. Pure. */
export function matrixScore(
  matrix: Pick<ClinicalMatrix, "scoreMethod" | "lookup">,
  likelihood: number | null | undefined,
  severity: number | null | undefined,
): number | null {
  if (!likelihood || !severity) return null;
  if (matrix.scoreMethod === "lookup")
    return matrix.lookup?.[likelihood - 1]?.[severity - 1] ?? null;
  return likelihood * severity;
}

/** Mirrors private.matrix_band: the highest band whose min the score reaches. Pure. */
export function matrixBand(
  matrix: Pick<ClinicalMatrix, "bands">,
  score: number | null | undefined,
): MatrixBand | null {
  if (score === null || score === undefined) return null;
  return [...matrix.bands].sort((a, b) => b.min - a.min).find((band) => score >= band.min) ?? null;
}

export interface HazardLike {
  status: HazardStatus;
  initialRating: number;
  residualRating: number | null;
}

/** The rating that counts for the gate: residual, else initial. Pure. */
export const currentRating = (hazard: HazardLike) => hazard.residualRating ?? hazard.initialRating;

/** Open or mitigated and above the acceptable rating (mirrors v_hazards.over_threshold). Pure. */
export const isOverThreshold = (hazard: HazardLike, acceptable: number) =>
  LIVE_HAZARD_STATUSES.includes(hazard.status) && currentRating(hazard) > acceptable;

/** What a hazard form still needs before it can be saved, as labels. Pure. */
export function hazardProblems(input: {
  title: string;
  initialSeverity: number | null;
  initialLikelihood: number | null;
  residualSeverity: number | null;
  residualLikelihood: number | null;
  status: HazardStatus;
  statusReason: string;
}): string[] {
  const problems: string[] = [];
  if (!input.title.trim()) problems.push("a title");
  if (!input.initialSeverity || !input.initialLikelihood)
    problems.push("an initial severity and likelihood");
  if (!input.residualSeverity !== !input.residualLikelihood)
    problems.push("both a residual severity and likelihood (or neither)");
  if ((input.status === "closed" || input.status === "transferred") && !input.statusReason.trim())
    problems.push(`a reason for marking it ${HAZARD_STATUS_LABELS[input.status].toLowerCase()}`);
  return problems;
}

export interface HazardExportRow {
  ref: string;
  title: string;
  status: HazardStatus;
  description: string | null;
  causes: string | null;
  effect: string | null;
  potentialHarm: string | null;
  existingControls: string | null;
  initialSeverity: number;
  initialLikelihood: number;
  initialRating: number;
  residualSeverity: number | null;
  residualLikelihood: number | null;
  residualRating: number | null;
  ownerName: string | null;
  source: "internal" | "supplier";
  supplierRef: string | null;
  raisedOn: string;
  reviewedOn: string | null;
  statusReason: string | null;
  controls: { description: string; status: ControlStatus; evidence: string | null }[];
}

export const HAZARD_LOG_HEADERS = [
  "Ref",
  "Hazard",
  "Description",
  "Cause(s)",
  "Effect",
  "Potential harm",
  "Existing controls",
  "Initial severity",
  "Initial likelihood",
  "Initial rating",
  "Additional controls",
  "Residual severity",
  "Residual likelihood",
  "Residual rating",
  "Status",
  "Status reason",
  "Owner",
  "Source",
  "Raised",
  "Last reviewed",
] as const;

/**
 * The hazard log as rows of cells in the conventional column order (HAZARD_LOG_HEADERS), with
 * levels shown by their matrix labels. Shared by the XLSX and printed exports. Pure.
 */
export function hazardLogRows(
  hazards: HazardExportRow[],
  matrix: Pick<ClinicalMatrix, "likelihood" | "severity">,
): (string | number)[][] {
  const label = (levels: MatrixLevel[], value: number | null) =>
    value === null ? "" : `${value} ${levels.find((l) => l.value === value)?.label ?? ""}`.trim();
  return hazards.map((h) => [
    h.ref,
    h.title,
    h.description ?? "",
    h.causes ?? "",
    h.effect ?? "",
    h.potentialHarm ?? "",
    h.existingControls ?? "",
    label(matrix.severity, h.initialSeverity),
    label(matrix.likelihood, h.initialLikelihood),
    h.initialRating,
    h.controls
      .map(
        (c) =>
          `${c.description} (${CONTROL_STATUS_LABELS[c.status]}${c.evidence ? `; ${c.evidence}` : ""})`,
      )
      .join("\n"),
    label(matrix.severity, h.residualSeverity),
    label(matrix.likelihood, h.residualLikelihood),
    h.residualRating ?? "",
    HAZARD_STATUS_LABELS[h.status],
    h.statusReason ?? "",
    h.ownerName ?? "",
    h.source === "supplier" ? `Supplier${h.supplierRef ? ` (${h.supplierRef})` : ""}` : "Internal",
    h.raisedOn,
    h.reviewedOn ?? "",
  ]);
}

/** Who may change the protected project settings (mirrors project_clinical_safety_guard). Pure. */
export function canRelaxSettings(input: {
  isWorkspacePmo: boolean;
  assignedCsoId: string | null;
  currentUserId: string;
}) {
  return (
    input.isWorkspacePmo || (!!input.assignedCsoId && input.assignedCsoId === input.currentUserId)
  );
}

/** What the register filter reads from a project row (services/clinical-safety ClinicalSafetyProject). */
export interface RegisterRowLike {
  applies: boolean;
  blockers: string[];
  overThreshold: number;
  documents: Partial<Record<SafetyDocumentKind, { latestStatus: SafetyDocumentStatus | null }>>;
}

export type SafetyRegisterFilter = "all" | "not_ready" | "over_threshold" | "awaiting";

/** Rows matching a filter chip (applies-only rows are listed; others are hidden). Pure. */
export function filterSafetyRegister<T extends RegisterRowLike>(
  rows: T[],
  filter: SafetyRegisterFilter,
) {
  const applying = rows.filter((r) => r.applies);
  if (filter === "not_ready") return applying.filter((r) => r.blockers.length > 0);
  if (filter === "over_threshold") return applying.filter((r) => r.overThreshold > 0);
  if (filter === "awaiting")
    return applying.filter((r) =>
      Object.values(r.documents).some((d) => d?.latestStatus === "in_review"),
    );
  return applying;
}

/**
 * Whether the person may decide a CSO step: they hold the role, and the project either has no
 * assigned CSO, or it's them, or they're a deputy (mirrors decide_clinical_safety_document). Pure.
 */
export function canSignOff(input: {
  holdsRole: boolean;
  isDeputy: boolean;
  assignedCsoId: string | null;
  currentUserId: string;
}) {
  if (!input.holdsRole) return false;
  return !input.assignedCsoId || input.assignedCsoId === input.currentUserId || input.isDeputy;
}

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  description: "Description",
  causes: "Causes",
  effect: "Effect",
  potential_harm: "Potential harm",
  existing_controls: "Existing controls",
  initial_severity: "Initial severity",
  initial_likelihood: "Initial likelihood",
  initial_rating: "Initial rating",
  residual_severity: "Residual severity",
  residual_likelihood: "Residual likelihood",
  residual_rating: "Residual rating",
  status: "Status",
  status_reason: "Status reason",
  owner_id: "Owner",
  source: "Source",
  supplier_ref: "Supplier reference",
  reviewed_on: "Last reviewed",
  evidence: "Evidence",
  due_date: "Due date",
};
export const HISTORY_ACTIONS: Record<string, string> = {
  created: "Raised",
  updated: "Changed",
  control_added: "Control added",
  control_updated: "Control changed",
  control_removed: "Control removed",
};

/** One history entry's changes as short "field: from → to" lines. Pure. */
export function historyLines(action: string, changes: Record<string, unknown>): string[] {
  const show = (v: unknown) => (v === null || v === undefined || v === "" ? "blank" : String(v));
  if (action === "control_added" || action === "control_removed") {
    const control = (changes["control"] ?? {}) as Record<string, unknown>;
    return [show(control["description"])];
  }
  if (action === "created") return [];
  return Object.entries(changes)
    .filter(([key]) => key !== "control_id" && key in FIELD_LABELS)
    .map(([key, raw]) => {
      const change = (raw ?? {}) as { from?: unknown; to?: unknown };
      return `${FIELD_LABELS[key]}: ${show(change.from)} → ${show(change.to)}`;
    });
}
