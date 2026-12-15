// Milestones and RAID (risks, issues) for one project, read and written through Supabase.
// Writes are gated by RLS: inserts/updates need can_edit_project(), deletes need a workspace
// manager. Each write selects the row back, so a write RLS silently filtered becomes a
// ServiceError("forbidden") instead of a false success.
import { programmeRefs, projectRefs } from "./hierarchy";
import type { MilestoneStatus, MilestoneType } from "@/data/types";
import { supabase } from "@/integrations/supabase/client";
import { forInsert, type Update } from "./db";
import {
  milestoneStatusLabel,
  milestoneTypeLabel,
  milestoneTypeValue,
  openClosedLabel,
  openClosedValue,
  responseLabel,
  responseValue,
  severityLabel,
  severityValue,
  type OpenClosedLabel,
  type ResponseLabel,
  type SeverityLabel,
} from "./labels";
import { ServiceError, unwrap, unwrapWrite } from "./service-error";
import { deleteRows, updateRow } from "./write";

export interface MilestoneItem {
  id: string;
  projectId: string;
  ref: string;
  title: string;
  type: MilestoneType;
  ownerId: string | null;
  baselineDate: string;
  forecastDate: string;
  actualDate: string | null;
  status: MilestoneStatus;
  slipDays: number;
  reportToCommittee: boolean;
  /** The lifecycle phase a gate milestone closes (required for gates). */
  phaseId: string | null;
  /** The forum that gives an approval milestone (required for approvals). */
  forumId: string | null;
  updatedAt: string;
}

export interface RiskItem {
  id: string;
  ref: string;
  title: string;
  description: string | null;
  ownerId: string | null;
  probability: number;
  impact: number;
  score: number;
  response: ResponseLabel;
  status: OpenClosedLabel;
  reviewDate: string | null;
  updatedAt: string;
}

export interface IssueItem {
  id: string;
  ref: string;
  title: string;
  description: string | null;
  ownerId: string | null;
  severity: SeverityLabel;
  status: OpenClosedLabel;
  dueDate: string | null;
  updatedAt: string;
}

// ---- Milestones -----------------------------------------------------------------------

export async function listMilestones(projectIds: string[]): Promise<MilestoneItem[]> {
  if (!projectIds.length) return [];
  // v_milestones predates approval milestones, so their forum comes from the table itself.
  const [view, forums] = await Promise.all([
    supabase
      .from("v_milestones")
      .select(
        "id, project_id, ref, title, type, owner_id, baseline_date, forecast_date, actual_date, status, slip_days, report_to_committee, phase_id, updated_at",
      )
      .in("project_id", projectIds)
      .order("forecast_date"),
    supabase
      .from("milestones")
      .select("id, forum_id")
      .in("project_id", projectIds)
      .not("forum_id", "is", null),
  ]);
  const rows = unwrap(view, "Loading milestones");
  const forumOf = new Map(
    unwrap(forums, "Loading milestones").map((row) => [row.id, row.forum_id]),
  );
  return rows.map((row) => ({
    id: row.id ?? "",
    projectId: row.project_id ?? "",
    ref: row.ref ?? "",
    title: row.title ?? "",
    type: milestoneTypeLabel[row.type ?? "delivery"],
    ownerId: row.owner_id,
    baselineDate: row.baseline_date ?? "",
    forecastDate: row.forecast_date ?? "",
    actualDate: row.actual_date,
    status: milestoneStatusLabel(row.status),
    slipDays: row.slip_days ?? 0,
    reportToCommittee: row.report_to_committee ?? false,
    phaseId: row.phase_id,
    forumId: forumOf.get(row.id ?? "") ?? null,
    updatedAt: row.updated_at ?? "",
  }));
}

export interface MilestoneInput {
  title?: string;
  type?: MilestoneType;
  ownerId?: string | null;
  baselineDate?: string;
  forecastDate?: string;
  actualDate?: string | null;
  reportToCommittee?: boolean;
  phaseId?: string | null;
  forumId?: string | null;
}

const milestoneFields = (input: MilestoneInput): Update<"milestones"> => ({
  ...(input.title !== undefined && { title: input.title.trim() }),
  ...(input.type !== undefined && { type: milestoneTypeValue[input.type] }),
  ...(input.ownerId !== undefined && { owner_id: input.ownerId }),
  ...(input.baselineDate !== undefined && { baseline_date: input.baselineDate }),
  ...(input.forecastDate !== undefined && { forecast_date: input.forecastDate }),
  ...(input.actualDate !== undefined && { actual_date: input.actualDate }),
  ...(input.reportToCommittee !== undefined && { report_to_committee: input.reportToCommittee }),
  ...(input.phaseId !== undefined && { phase_id: input.phaseId }),
  ...(input.forumId !== undefined && { forum_id: input.forumId }),
});

export async function createMilestone(
  projectId: string,
  input: MilestoneInput & { title: string; forecastDate: string },
) {
  if (!input.title.trim()) throw new ServiceError("invalid", "Give the milestone a title.");
  const fields = milestoneFields(input);
  return unwrapWrite(
    await supabase
      .from("milestones")
      .insert(
        forInsert<"milestones">({
          ...fields,
          project_id: projectId,
          title: input.title.trim(),
          forecast_date: input.forecastDate,
          baseline_date: input.baselineDate ?? input.forecastDate,
        }),
      )
      .select("id")
      .single(),
    "Adding the milestone",
  );
}

/** Forecast changes are recorded in milestone_forecast_history by a database trigger. */
export async function updateMilestone(id: string, input: MilestoneInput, lastSeen?: string | null) {
  const fields = milestoneFields(input);
  if (!Object.keys(fields).length) return;
  return updateRow("milestones", id, fields, { context: "Saving the milestone", lastSeen });
}

/** Managers only (RLS). */
export async function deleteMilestones(ids: string[]) {
  await deleteRows("milestones", ids, "Deleting milestones");
}

// ---- RAID -------------------------------------------------------------------------------

export async function listRaid(
  projectId: string,
): Promise<{ risks: RiskItem[]; issues: IssueItem[] }> {
  const [risks, issues] = await Promise.all([
    supabase
      .from("risks")
      .select(
        "id, ref, title, description, owner_id, probability, impact, score, response, status, review_date, updated_at",
      )
      .eq("project_id", projectId)
      .order("score", { ascending: false })
      .order("ref"),
    supabase
      .from("issues")
      .select("id, ref, title, description, owner_id, severity, status, due_date, updated_at")
      .eq("project_id", projectId)
      .order("ref"),
  ]);
  return {
    risks: unwrap(risks, "Loading risks").map((row) => ({
      id: row.id,
      ref: row.ref,
      title: row.title,
      description: row.description,
      ownerId: row.owner_id,
      probability: row.probability,
      impact: row.impact,
      score: row.score ?? row.probability * row.impact,
      response: responseLabel[row.response],
      status: openClosedLabel[row.status],
      reviewDate: row.review_date,
      updatedAt: row.updated_at,
    })),
    issues: unwrap(issues, "Loading issues").map((row) => ({
      id: row.id,
      ref: row.ref,
      title: row.title,
      description: row.description,
      ownerId: row.owner_id,
      severity: severityLabel[row.severity],
      status: openClosedLabel[row.status],
      dueDate: row.due_date,
      updatedAt: row.updated_at,
    })),
  };
}

export interface RiskInput {
  title?: string;
  description?: string | null;
  ownerId?: string | null;
  probability?: number;
  impact?: number;
  response?: ResponseLabel;
  status?: OpenClosedLabel;
  reviewDate?: string | null;
}

const scale = (value: number, label: string) => {
  if (!Number.isInteger(value) || value < 1 || value > 5)
    throw new ServiceError("invalid", `${label} must be a whole number from 1 to 5.`);
  return value;
};

const riskFields = (input: RiskInput): Update<"risks"> => ({
  ...(input.title !== undefined && { title: input.title.trim() }),
  ...(input.description !== undefined && { description: input.description }),
  ...(input.ownerId !== undefined && { owner_id: input.ownerId }),
  ...(input.probability !== undefined && { probability: scale(input.probability, "Probability") }),
  ...(input.impact !== undefined && { impact: scale(input.impact, "Impact") }),
  ...(input.response !== undefined && { response: responseValue[input.response] }),
  ...(input.status !== undefined && {
    status: openClosedValue[input.status],
    closed_at: input.status === "Closed" ? new Date().toISOString() : null,
  }),
  ...(input.reviewDate !== undefined && { review_date: input.reviewDate }),
});

export async function createRisk(projectId: string, input: RiskInput & { title: string }) {
  if (!input.title.trim()) throw new ServiceError("invalid", "Give the risk a title.");
  return unwrapWrite(
    await supabase
      .from("risks")
      .insert(
        forInsert<"risks">({
          probability: 3,
          impact: 3,
          ...riskFields(input),
          title: input.title.trim(),
          project_id: projectId,
        }),
      )
      .select("id")
      .single(),
    "Adding the risk",
  );
}

export async function updateRisk(id: string, input: RiskInput, lastSeen?: string | null) {
  const fields = riskFields(input);
  if (!Object.keys(fields).length) return;
  return updateRow("risks", id, fields, { context: "Saving the risk", lastSeen });
}

/** Managers only (RLS). The audit log keeps a copy of the deleted row. */
export async function deleteRisks(ids: string[]) {
  await deleteRows("risks", ids, "Deleting risks");
}

export interface IssueInput {
  title?: string;
  description?: string | null;
  ownerId?: string | null;
  severity?: SeverityLabel;
  status?: OpenClosedLabel;
  dueDate?: string | null;
}

const issueFields = (input: IssueInput): Update<"issues"> => ({
  ...(input.title !== undefined && { title: input.title.trim() }),
  ...(input.description !== undefined && { description: input.description }),
  ...(input.ownerId !== undefined && { owner_id: input.ownerId }),
  ...(input.severity !== undefined && { severity: severityValue[input.severity] }),
  ...(input.status !== undefined && {
    status: openClosedValue[input.status],
    closed_at: input.status === "Closed" ? new Date().toISOString() : null,
  }),
  ...(input.dueDate !== undefined && { due_date: input.dueDate }),
});

export async function createIssue(projectId: string, input: IssueInput & { title: string }) {
  if (!input.title.trim()) throw new ServiceError("invalid", "Give the issue a title.");
  return unwrapWrite(
    await supabase
      .from("issues")
      .insert(
        forInsert<"issues">({
          ...issueFields(input),
          title: input.title.trim(),
          project_id: projectId,
        }),
      )
      .select("id")
      .single(),
    "Adding the issue",
  );
}

export async function updateIssue(id: string, input: IssueInput, lastSeen?: string | null) {
  const fields = issueFields(input);
  if (!Object.keys(fields).length) return;
  return updateRow("issues", id, fields, { context: "Saving the issue", lastSeen });
}

/** Managers only (RLS). */
export async function deleteIssues(ids: string[]) {
  await deleteRows("issues", ids, "Deleting issues");
}

// ---- Organisation-wide RAID (RAIDD register) ---------------------------------------------

export interface ScopedRisk extends RiskItem {
  projectId: string | null;
  programmeId: string | null;
  workspaceId: string;
  projectCode: string | null;
  projectName: string;
  programmeName: string;
}
export interface ScopedIssue extends IssueItem {
  projectId: string | null;
  programmeId: string | null;
  workspaceId: string;
  projectCode: string | null;
  projectName: string;
  programmeName: string;
}

/** Every visible risk and issue in the organisation, with the project or programme it sits in. */
export async function listOrgRaid(orgId: string) {
  const [risks, issues, projects, programmes] = await Promise.all([
    supabase
      .from("risks")
      .select(
        "id, ref, title, description, owner_id, probability, impact, score, response, status, review_date, updated_at, project_id, programme_id, workspace_id",
      )
      .eq("organisation_id", orgId)
      .order("score", { ascending: false }),
    supabase
      .from("issues")
      .select(
        "id, ref, title, description, owner_id, severity, status, due_date, updated_at, project_id, programme_id, workspace_id",
      )
      .eq("organisation_id", orgId)
      .order("ref"),
    projectRefs(orgId),
    programmeRefs(orgId),
  ]);
  const projectById = new Map(
    unwrap(projects, "Loading projects").map((row) => [row.id ?? "", row]),
  );
  const programmeName = new Map(
    unwrap(programmes, "Loading programmes").map((row) => [row.id, row.name]),
  );
  const where = (projectId: string | null, programmeId: string | null) => {
    const project = projectId ? projectById.get(projectId) : undefined;
    const programme = programmeId ?? project?.programme_id ?? null;
    return {
      projectId,
      programmeId: programme,
      projectCode: project?.code ?? null,
      projectName: project?.name ?? (programme && programmeName.get(programme)) ?? "Portfolio",
      programmeName: (programme && programmeName.get(programme)) || "Portfolio",
    };
  };
  return {
    risks: unwrap(risks, "Loading risks").map((row): ScopedRisk => ({
      id: row.id,
      ref: row.ref,
      title: row.title,
      description: row.description,
      ownerId: row.owner_id,
      probability: row.probability,
      impact: row.impact,
      score: row.score ?? row.probability * row.impact,
      response: responseLabel[row.response],
      status: openClosedLabel[row.status],
      reviewDate: row.review_date,
      updatedAt: row.updated_at,
      workspaceId: row.workspace_id,
      ...where(row.project_id, row.programme_id),
    })),
    issues: unwrap(issues, "Loading issues").map((row): ScopedIssue => ({
      id: row.id,
      ref: row.ref,
      title: row.title,
      description: row.description,
      ownerId: row.owner_id,
      severity: severityLabel[row.severity],
      status: openClosedLabel[row.status],
      dueDate: row.due_date,
      updatedAt: row.updated_at,
      workspaceId: row.workspace_id,
      ...where(row.project_id, row.programme_id),
    })),
  };
}

/** Forecast date recorded for each milestone at each reporting point (milestone trend analysis). */
export async function listForecastHistory(projectId: string) {
  const rows = unwrap(
    await supabase
      .from("milestone_forecast_history")
      .select("milestone_id, reporting_date, forecast_date")
      .eq("project_id", projectId)
      .order("reporting_date"),
    "Loading forecast history",
  );
  return rows.map((row) => ({
    milestoneId: row.milestone_id,
    reportingDate: row.reporting_date,
    forecastDate: row.forecast_date,
  }));
}
