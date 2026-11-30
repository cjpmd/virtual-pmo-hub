// Clinical safety (NHS-6): a project's clinical safety settings, hazard log, controls, history,
// safety documents and CSO sign-off, the organisation's settings and the go-live gate. Migration
// 20261129204000_nhs_6_clinical_safety. The database rates hazards on the hazard's own matrix,
// numbers refs and versions, keeps the history, refuses relaxing the gate unless the caller is the
// workspace PMO / admin or the project's CSO, and blocks go-live until the gate is met. Status
// changes go through the RPCs; everything else through the shared write helper.
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  DOCUMENT_STATUSES,
  HAZARD_STATUSES,
  toClinicalMatrix,
  type ClinicalMatrix,
  type ControlStatus,
  type HazardExportRow,
  type HazardStatus,
  type SafetyDocumentKind,
  type SafetyDocumentStatus,
  type SafetyStandard,
} from "@/data/clinical-safety";
import { unwrap, unwrapMaybe } from "./service-error";
import { deleteRow, insertRow, updateRow, type Written } from "./write";

type ProjectRow = Database["public"]["Views"]["v_clinical_safety_projects"]["Row"];
type HazardViewRow = Database["public"]["Views"]["v_hazards"]["Row"];

export interface DocumentVersionSummary {
  approvedVersion: number | null;
  latestVersion: number | null;
  latestStatus: SafetyDocumentStatus | null;
}

export interface ClinicalSafetyProject {
  id: string;
  projectId: string;
  workspaceId: string;
  projectCode: string;
  projectName: string;
  applies: boolean;
  standard: SafetyStandard;
  csoProfileId: string | null;
  csoName: string | null;
  acceptableRating: number;
  gateEnabled: boolean;
  goLiveMilestoneId: string | null;
  goLiveLabel: string | null;
  goLiveForecast: string | null;
  goLiveActual: string | null;
  notes: string;
  openHazards: number;
  overThreshold: number;
  worstRating: number | null;
  documents: Partial<Record<SafetyDocumentKind, DocumentVersionSummary>>;
  blockers: string[];
  isSample: boolean;
  updatedAt: string;
}

export interface Hazard {
  id: string;
  projectId: string;
  projectCode: string;
  ref: string;
  title: string;
  description: string | null;
  causes: string | null;
  effect: string | null;
  potentialHarm: string | null;
  existingControls: string | null;
  matrixId: string;
  initialSeverity: number;
  initialLikelihood: number;
  initialRating: number;
  residualSeverity: number | null;
  residualLikelihood: number | null;
  residualRating: number | null;
  currentRating: number;
  bandLabel: string | null;
  bandColour: string | null;
  overThreshold: boolean;
  status: HazardStatus;
  statusReason: string | null;
  ownerId: string | null;
  ownerName: string | null;
  source: "internal" | "supplier";
  supplierRef: string | null;
  raisedOn: string;
  reviewedOn: string | null;
  controlsTotal: number;
  controlsDone: number;
  isSample: boolean;
  updatedAt: string;
}

export interface HazardControl {
  id: string;
  hazardId: string;
  description: string;
  ownerId: string | null;
  status: ControlStatus;
  evidence: string | null;
  dueDate: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface HazardHistoryEntry {
  id: string;
  action: string;
  changes: Record<string, unknown>;
  changedBy: string | null;
  changedAt: string;
}

export interface SafetyDocument {
  id: string;
  projectId: string;
  kind: SafetyDocumentKind;
  version: number;
  title: string;
  summary: string;
  documentId: string | null;
  status: SafetyDocumentStatus;
  gateId: string | null;
  hazardSnapshot: unknown[] | null;
  submittedAt: string | null;
  decidedAt: string | null;
  isSample: boolean;
  updatedAt: string;
}

export interface SafetyStep {
  stepId: string;
  gateId: string;
  roleLabel: string;
  decision: "approved" | "rejected" | null;
  comment: string | null;
  approverId: string | null;
  decidedAt: string | null;
}

export interface Readiness {
  applies: boolean;
  gated: boolean;
  ready: boolean;
  blockers: string[];
}

export interface ClinicalSafetyGap {
  projectId: string;
  code: string;
  name: string;
  phaseName: string | null;
  goLiveDone: boolean;
  blockers: string[];
}

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const toHazardStatus = (v: unknown): HazardStatus =>
  HAZARD_STATUSES.includes(v as HazardStatus) ? (v as HazardStatus) : "open";
const toDocStatus = (v: unknown): SafetyDocumentStatus =>
  DOCUMENT_STATUSES.includes(v as SafetyDocumentStatus) ? (v as SafetyDocumentStatus) : "draft";
const toStandard = (v: unknown): SafetyStandard =>
  v === "dcb0129" || v === "both" ? v : "dcb0160";
const toKind = (v: unknown): SafetyDocumentKind =>
  v === "crmp" || v === "hazard_log" ? v : "safety_case";
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** v_clinical_safety_projects.documents read safely. Pure. */
export function toDocumentSummaries(value: unknown): ClinicalSafetyProject["documents"] {
  const out: ClinicalSafetyProject["documents"] = {};
  for (const [kind, raw] of Object.entries(asRecord(value))) {
    if (kind !== "crmp" && kind !== "safety_case" && kind !== "hazard_log") continue;
    const r = asRecord(raw);
    const num = (v: unknown) => (typeof v === "number" ? v : null);
    out[kind] = {
      approvedVersion: num(r["approved_version"]),
      latestVersion: num(r["latest_version"]),
      latestStatus: r["latest_status"] ? toDocStatus(r["latest_status"]) : null,
    };
  }
  return out;
}

export function toProject(r: ProjectRow): ClinicalSafetyProject {
  return {
    id: r.id ?? "",
    projectId: r.project_id ?? "",
    workspaceId: r.workspace_id ?? "",
    projectCode: r.project_code ?? "",
    projectName: r.project_name ?? "",
    applies: r.applies ?? false,
    standard: toStandard(r.standard),
    csoProfileId: r.cso_profile_id,
    csoName: r.cso_name,
    acceptableRating: r.acceptable_rating ?? 3,
    gateEnabled: r.gate_enabled ?? true,
    goLiveMilestoneId: r.go_live_milestone_id,
    goLiveLabel: r.go_live_ref ? `${r.go_live_ref} · ${r.go_live_title ?? ""}` : null,
    goLiveForecast: r.go_live_forecast,
    goLiveActual: r.go_live_actual,
    notes: r.notes ?? "",
    openHazards: r.open_hazards ?? 0,
    overThreshold: r.over_threshold ?? 0,
    worstRating: r.worst_rating,
    documents: toDocumentSummaries(r.documents),
    blockers: strings(r.blockers),
    isSample: r.is_sample ?? false,
    updatedAt: r.updated_at ?? "",
  };
}

export function toHazard(r: HazardViewRow): Hazard {
  const band = asRecord(r.current_band);
  return {
    id: r.id ?? "",
    projectId: r.project_id ?? "",
    projectCode: r.project_code ?? "",
    ref: r.ref ?? "",
    title: r.title ?? "",
    description: r.description,
    causes: r.causes,
    effect: r.effect,
    potentialHarm: r.potential_harm,
    existingControls: r.existing_controls,
    matrixId: r.risk_matrix_id ?? "",
    initialSeverity: r.initial_severity ?? 1,
    initialLikelihood: r.initial_likelihood ?? 1,
    initialRating: r.initial_rating ?? 0,
    residualSeverity: r.residual_severity,
    residualLikelihood: r.residual_likelihood,
    residualRating: r.residual_rating,
    currentRating: r.current_rating ?? r.initial_rating ?? 0,
    bandLabel: typeof band["label"] === "string" ? band["label"] : null,
    bandColour: typeof band["colour"] === "string" ? band["colour"] : null,
    overThreshold: r.over_threshold ?? false,
    status: toHazardStatus(r.status),
    statusReason: r.status_reason,
    ownerId: r.owner_id,
    ownerName: r.owner_name,
    source: r.source === "supplier" ? "supplier" : "internal",
    supplierRef: r.supplier_ref,
    raisedOn: r.raised_on ?? "",
    reviewedOn: r.reviewed_on,
    controlsTotal: r.controls_total ?? 0,
    controlsDone: r.controls_done ?? 0,
    isSample: r.is_sample ?? false,
    updatedAt: r.updated_at ?? "",
  };
}

export function toDocument(
  r: Database["public"]["Tables"]["clinical_safety_documents"]["Row"],
): SafetyDocument {
  return {
    id: r.id,
    projectId: r.project_id,
    kind: toKind(r.kind),
    version: r.version,
    title: r.title,
    summary: r.summary ?? "",
    documentId: r.document_id,
    status: toDocStatus(r.status),
    gateId: r.gate_id,
    hazardSnapshot: Array.isArray(r.hazard_snapshot) ? r.hazard_snapshot : null,
    submittedAt: r.submitted_at,
    decidedAt: r.decided_at,
    isSample: r.is_sample,
    updatedAt: r.updated_at,
  };
}

/** clinical_safety_readiness's result read safely; null when clinical safety isn't set up. Pure. */
export function toReadiness(value: unknown): Readiness | null {
  if (value === null || value === undefined) return null;
  const r = asRecord(value);
  return {
    applies: r["applies"] === true,
    gated: r["gated"] === true,
    ready: r["ready"] === true,
    blockers: strings(r["blockers"]),
  };
}

// ------------------------------------------------------------------------------------- reads

export async function getProjectClinicalSafety(
  projectId: string,
): Promise<ClinicalSafetyProject | null> {
  const row = unwrapMaybe(
    await supabase
      .from("v_clinical_safety_projects")
      .select("*")
      .eq("project_id", projectId)
      .maybeSingle(),
    "Couldn't load clinical safety",
  );
  return row ? toProject(row) : null;
}

export async function listClinicalSafetyProjects(): Promise<ClinicalSafetyProject[]> {
  const rows = unwrap(
    await supabase.from("v_clinical_safety_projects").select("*").order("project_code"),
    "Couldn't load clinical safety projects",
  );
  return rows.map(toProject);
}

export async function listHazards(projectId: string): Promise<Hazard[]> {
  const rows = unwrap(
    await supabase.from("v_hazards").select("*").eq("project_id", projectId).order("ref"),
    "Couldn't load the hazard log",
  );
  return rows.map(toHazard);
}

export async function listHazardControls(projectId: string): Promise<HazardControl[]> {
  const rows = unwrap(
    await supabase
      .from("hazard_controls")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order")
      .order("created_at"),
    "Couldn't load the hazard controls",
  );
  return rows.map((r) => ({
    id: r.id,
    hazardId: r.hazard_id,
    description: r.description,
    ownerId: r.owner_id,
    status: r.status as ControlStatus,
    evidence: r.evidence,
    dueDate: r.due_date,
    sortOrder: r.sort_order,
    updatedAt: r.updated_at,
  }));
}

export async function listHazardHistory(hazardId: string): Promise<HazardHistoryEntry[]> {
  const rows = unwrap(
    await supabase
      .from("hazard_history")
      .select("*")
      .eq("hazard_id", hazardId)
      .order("changed_at", { ascending: false }),
    "Couldn't load the hazard history",
  );
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    changes: asRecord(r.changes),
    changedBy: r.changed_by,
    changedAt: r.changed_at,
  }));
}

export async function listSafetyDocuments(projectId: string): Promise<SafetyDocument[]> {
  const rows = unwrap(
    await supabase
      .from("clinical_safety_documents")
      .select("*")
      .eq("project_id", projectId)
      .order("kind")
      .order("version", { ascending: false }),
    "Couldn't load the safety documents",
  );
  return rows.map(toDocument);
}

/** The sign-off steps of the given gates (one CSO step each). */
export async function listSafetySteps(gateIds: string[]): Promise<SafetyStep[]> {
  if (!gateIds.length) return [];
  const rows = unwrap(
    await supabase
      .from("approval_steps")
      .select("id, gate_id, required_role, decision, comment, approver_id, decided_at")
      .in("gate_id", gateIds),
    "Couldn't load the sign-off steps",
  );
  return rows.map((r) => ({
    stepId: r.id,
    gateId: r.gate_id,
    roleLabel: r.required_role,
    decision: r.decision === "approved" || r.decision === "rejected" ? r.decision : null,
    comment: r.comment,
    approverId: r.approver_id,
    decidedAt: r.decided_at,
  }));
}

export async function getReadiness(projectId: string): Promise<Readiness | null> {
  const data = unwrapMaybe(
    await supabase.rpc("clinical_safety_readiness", { p_project: projectId }),
    "Couldn't check go-live readiness",
  );
  return toReadiness(data);
}

export async function listClinicalSafetyGaps(orgId: string): Promise<ClinicalSafetyGap[]> {
  const rows = unwrap(
    await supabase.rpc("clinical_safety_gaps", { p_org: orgId }),
    "Couldn't load projects missing clinical safety sign-off",
  );
  return rows.map((r) => ({
    projectId: r.project_id,
    code: r.code,
    name: r.name,
    phaseName: r.phase_name,
    goLiveDone: r.go_live_done,
    blockers: r.blockers ?? [],
  }));
}

/** The matrices for the given ids, plus the organisation's configured clinical matrix. */
export async function listClinicalMatrices(
  orgId: string,
  matrixKey: string,
): Promise<ClinicalMatrix[]> {
  const rows = unwrap(
    await supabase
      .from("risk_matrices")
      .select(
        "id, organisation_id, key, name, likelihood_levels, consequence_levels, score_method, score_lookup, bands",
      )
      .or(`organisation_id.is.null,organisation_id.eq.${orgId}`),
    "Couldn't load the clinical risk matrix",
  );
  // The organisation's own row with a key wins over the system row with that key.
  const sorted = [...rows].sort(
    (a, b) => Number(b.organisation_id !== null) - Number(a.organisation_id !== null),
  );
  const matrices = sorted.map(toClinicalMatrix);
  const preferred =
    matrices.find((m) => m.key === matrixKey) ?? matrices.find((m) => m.key === "dcb_clinical");
  return preferred ? [preferred, ...matrices.filter((m) => m.id !== preferred.id)] : matrices;
}

/** The project's current files, to attach to a safety document version. */
export async function listProjectFiles(projectId: string): Promise<{ id: string; name: string }[]> {
  const rows = unwrap(
    await supabase
      .from("documents")
      .select("id, file_name, version")
      .eq("project_id", projectId)
      .is("archived_at", null)
      .order("file_name"),
    "Couldn't load the project's files",
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.version > 1 ? `${r.file_name} (v${r.version})` : r.file_name,
  }));
}

/** Active resources, for hazard and control owners. */
export async function listOwnerOptions(orgId: string): Promise<{ id: string; name: string }[]> {
  return unwrap(
    await supabase
      .from("resources")
      .select("id, name")
      .eq("organisation_id", orgId)
      .eq("is_active", true)
      .order("name"),
    "Couldn't load people",
  );
}

// ------------------------------------------------------------------------------------ writes

export interface ProjectSettingsEdit {
  applies?: boolean;
  standard?: SafetyStandard;
  csoProfileId?: string | null;
  acceptableRating?: number;
  gateEnabled?: boolean;
  goLiveMilestoneId?: string | null;
  notes?: string | null;
}

const settingsFields = (edit: ProjectSettingsEdit) => ({
  ...(edit.applies !== undefined ? { applies: edit.applies } : {}),
  ...(edit.standard !== undefined ? { standard: edit.standard } : {}),
  ...(edit.csoProfileId !== undefined ? { cso_profile_id: edit.csoProfileId } : {}),
  ...(edit.acceptableRating !== undefined ? { acceptable_rating: edit.acceptableRating } : {}),
  ...(edit.gateEnabled !== undefined ? { gate_enabled: edit.gateEnabled } : {}),
  ...(edit.goLiveMilestoneId !== undefined ? { go_live_milestone_id: edit.goLiveMilestoneId } : {}),
  ...(edit.notes !== undefined ? { notes: edit.notes?.trim() || null } : {}),
});

/** Sets up clinical safety on a project; the acceptable rating defaults to the organisation's. */
export async function setUpClinicalSafety(
  projectId: string,
  edit: ProjectSettingsEdit = {},
): Promise<Written> {
  return insertRow(
    "project_clinical_safety",
    { project_id: projectId, ...settingsFields(edit) },
    "Couldn't set up clinical safety",
  );
}

export async function saveProjectSettings(
  id: string,
  edit: ProjectSettingsEdit,
  lastSeen: string,
): Promise<Written> {
  return updateRow("project_clinical_safety", id, settingsFields(edit), {
    context: "Couldn't save the clinical safety settings",
    lastSeen,
  });
}

export interface HazardInput {
  title: string;
  description: string;
  causes: string;
  effect: string;
  potentialHarm: string;
  existingControls: string;
  initialSeverity: number;
  initialLikelihood: number;
  residualSeverity: number | null;
  residualLikelihood: number | null;
  status: HazardStatus;
  statusReason: string;
  ownerId: string | null;
  source: "internal" | "supplier";
  supplierRef: string;
  reviewedOn: string | null;
}

const text = (v: string) => v.trim() || null;
const hazardFields = (h: HazardInput) => ({
  title: h.title.trim(),
  description: text(h.description),
  causes: text(h.causes),
  effect: text(h.effect),
  potential_harm: text(h.potentialHarm),
  existing_controls: text(h.existingControls),
  initial_severity: h.initialSeverity,
  initial_likelihood: h.initialLikelihood,
  residual_severity: h.residualSeverity,
  residual_likelihood: h.residualLikelihood,
  status: h.status,
  status_reason: text(h.statusReason),
  owner_id: h.ownerId,
  source: h.source,
  supplier_ref: h.source === "supplier" ? text(h.supplierRef) : null,
  reviewed_on: h.reviewedOn,
});

export async function addHazard(projectId: string, input: HazardInput): Promise<Written> {
  return insertRow(
    "hazards",
    // The matrix and ratings are set by the database (the organisation's clinical matrix).
    { project_id: projectId, ...hazardFields(input) },
    "Couldn't add the hazard",
  );
}

export async function saveHazard(
  id: string,
  input: HazardInput,
  lastSeen: string,
): Promise<Written> {
  return updateRow("hazards", id, hazardFields(input), {
    context: "Couldn't save the hazard",
    lastSeen,
  });
}

export interface ControlInput {
  description: string;
  ownerId: string | null;
  status: ControlStatus;
  evidence: string;
  dueDate: string | null;
}

export async function addControl(
  projectId: string,
  hazardId: string,
  input: ControlInput,
  sortOrder: number,
): Promise<Written> {
  return insertRow(
    "hazard_controls",
    {
      hazard_id: hazardId,
      // Overwritten from the hazard by the tenant guard.
      project_id: projectId,
      description: input.description.trim(),
      owner_id: input.ownerId,
      status: input.status,
      evidence: text(input.evidence),
      due_date: input.dueDate,
      sort_order: sortOrder,
    },
    "Couldn't add the control",
  );
}

export async function saveControl(
  id: string,
  input: ControlInput,
  lastSeen: string,
): Promise<Written> {
  return updateRow(
    "hazard_controls",
    id,
    {
      description: input.description.trim(),
      owner_id: input.ownerId,
      status: input.status,
      evidence: text(input.evidence),
      due_date: input.dueDate,
    },
    { context: "Couldn't save the control", lastSeen },
  );
}

export async function removeControl(id: string) {
  await deleteRow("hazard_controls", id, "Couldn't remove the control");
}

/** A new draft version of a document kind (the database numbers it and names it). */
export async function startDocumentVersion(
  projectId: string,
  kind: SafetyDocumentKind,
  carry: { title?: string | undefined; summary?: string | undefined } = {},
): Promise<Written> {
  return insertRow(
    "clinical_safety_documents",
    {
      project_id: projectId,
      kind,
      title: carry.title ?? "",
      summary: carry.summary?.trim() || null,
    },
    "Couldn't start a new version",
  );
}

export async function saveDocument(
  id: string,
  edit: { title?: string; summary?: string; documentId?: string | null },
  lastSeen: string,
): Promise<Written> {
  return updateRow(
    "clinical_safety_documents",
    id,
    {
      ...(edit.title !== undefined ? { title: edit.title.trim() } : {}),
      ...(edit.summary !== undefined ? { summary: edit.summary.trim() || null } : {}),
      ...(edit.documentId !== undefined ? { document_id: edit.documentId } : {}),
    },
    { context: "Couldn't save the document", lastSeen },
  );
}

export async function deleteDraftDocument(id: string) {
  await deleteRow("clinical_safety_documents", id, "Couldn't delete the draft");
}

export async function submitDocument(id: string, lastSeen?: string) {
  return unwrap(
    await supabase.rpc("submit_clinical_safety_document", {
      p_id: id,
      ...(lastSeen ? { p_updated_at: lastSeen } : {}),
    }),
    "Couldn't submit for CSO sign-off",
  );
}

export async function decideDocument(
  stepId: string,
  decision: "approved" | "rejected",
  comment?: string,
) {
  return unwrap(
    await supabase.rpc("decide_clinical_safety_document", {
      p_step: stepId,
      p_decision: decision,
      ...(comment?.trim() ? { p_comment: comment.trim() } : {}),
    }),
    "Couldn't record the decision",
  );
}

export interface OrgClinicalSafetySettings {
  acceptableRating?: number;
  matrixKey?: string;
  gatePhaseId?: string | null;
}

export async function setOrgClinicalSafetySettings(
  orgId: string,
  settings: OrgClinicalSafetySettings,
) {
  return unwrap(
    await supabase.rpc("set_clinical_safety_settings", {
      p_org: orgId,
      p_settings: settings as unknown as Json,
    }),
    "Couldn't save the clinical safety settings",
  );
}

/** Hazards and their controls in the export shape (owner names resolved). Pure. */
export function toExportRows(hazards: Hazard[], controls: HazardControl[]): HazardExportRow[] {
  return hazards.map((h) => ({
    ref: h.ref,
    title: h.title,
    status: h.status,
    description: h.description,
    causes: h.causes,
    effect: h.effect,
    potentialHarm: h.potentialHarm,
    existingControls: h.existingControls,
    initialSeverity: h.initialSeverity,
    initialLikelihood: h.initialLikelihood,
    initialRating: h.initialRating,
    residualSeverity: h.residualSeverity,
    residualLikelihood: h.residualLikelihood,
    residualRating: h.residualRating,
    ownerName: h.ownerName,
    source: h.source,
    supplierRef: h.supplierRef,
    raisedOn: h.raisedOn,
    reviewedOn: h.reviewedOn,
    statusReason: h.statusReason,
    controls: controls
      .filter((c) => c.hazardId === h.id)
      .map((c) => ({ description: c.description, status: c.status, evidence: c.evidence })),
  }));
}
