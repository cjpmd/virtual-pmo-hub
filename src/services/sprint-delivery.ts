// Sprint delivery in Supabase (work package 3.2, schema in docs/sql/3-1-sprints.sql).
//
// Reads a project's backlog (work_items), sprints, commitments, delivery settings and the
// organisation's holiday dates into the ProjectDelivery shape the Delivery screens use
// (services/sprints.ts). Writes go through the shared write helper (write.ts) so the updated_at
// check applies, except starting and closing a sprint, which only the start_sprint /
// close_sprint RPCs may do (the database refuses a plain state change).
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { listPeople } from "./hierarchy";
import { unwrap } from "./service-error";
import { deleteRows, insertRow, updateRow } from "./write";
import {
  BACKLOG_STATUS,
  byRank,
  defaultSettings,
  nextSprintPlan,
  statusesFor,
  type DeliverySettings,
  type ItemType,
  type NonWorkingPeriod,
  type ProjectDelivery,
  type Sprint,
  type WorkItem,
  type WorkUnit,
} from "./sprints";

type WorkItemStatus = Database["public"]["Enums"]["work_item_status"];
type WorkItemType = Database["public"]["Enums"]["work_item_type"];
type SettingsRow = Database["public"]["Tables"]["project_delivery_settings"]["Row"];
type SprintRow = Database["public"]["Tables"]["sprints"]["Row"];

const num = (value: number | string | null | undefined) =>
  value === null || value === undefined ? null : Number(value);

export function settingsFrom(row: SettingsRow | null): DeliverySettings {
  const base = defaultSettings();
  if (!row) return base;
  return {
    approach: row.approach as DeliverySettings["approach"],
    workUnit: row.work_unit as WorkUnit,
    sprintLengthDays: row.sprint_length_days,
    baselineScope: num(row.baseline_scope) ?? base.baselineScope,
    baselineStart: row.baseline_start ?? base.baselineStart,
    baselinePeriods: row.baseline_periods ?? base.baselinePeriods,
    ragToleranceDays: row.rag_tolerance_days,
    planVelocity: num(row.plan_velocity) ?? undefined,
  };
}

export function sprintFrom(row: SprintRow): Sprint {
  return {
    id: row.id,
    name: row.name,
    goal: row.goal ?? "",
    start: row.start_date,
    end: row.end_date,
    status: row.state,
    capacityUnits: num(row.capacity_units) ?? 0,
    ...(row.committed_units != null && { committedUnits: Number(row.committed_units) }),
    ...(row.completed_units != null && { completedUnits: Number(row.completed_units) }),
    ...(row.added_units != null && { addedUnits: Number(row.added_units) }),
    ...(row.removed_units != null && { removedUnits: Number(row.removed_units) }),
    ...(row.closed_at && { closedAt: row.closed_at.slice(0, 10) }),
    updatedAt: row.updated_at,
  };
}

/** The estimate the screens edit: story points, effort hours, or none when counting tasks. */
export const estimateOf = (
  unit: WorkUnit,
  row: { story_points: number | null; estimated_effort_hours: number | null },
) =>
  unit === "tasks"
    ? null
    : num(unit === "effort_hours" ? row.estimated_effort_hours : row.story_points);

/** The work_items column an estimate is stored in. */
export const estimateColumn = (unit: WorkUnit) =>
  unit === "effort_hours" ? ("estimated_effort_hours" as const) : ("story_points" as const);

/** Holiday dates as one-day closures, one per date (several calendars may share a date). */
export function closuresFrom(rows: { date: string; name: string }[]): NonWorkingPeriod[] {
  const byDate = new Map<string, string>();
  for (const row of rows) if (!byDate.has(row.date)) byDate.set(row.date, row.name);
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, name]) => ({ id: `hol-${date}`, name, start: date, end: date }));
}

export async function loadDelivery(orgId: string, projectId: string): Promise<ProjectDelivery> {
  const [settings, items, buckets, assignees, sprints, commitments, holidays, people] =
    await Promise.all([
      supabase
        .from("project_delivery_settings")
        .select("*")
        .eq("project_id", projectId)
        .maybeSingle(),
      supabase
        .from("work_items")
        .select(
          "id, title, item_type, story_points, estimated_effort_hours, status, sprint_id, bucket_id, backlog_rank, created_at, done_at, updated_at",
        )
        .eq("project_id", projectId)
        .is("deleted_at", null)
        .neq("status", "cancelled"),
      supabase.from("project_buckets").select("id, name").eq("project_id", projectId),
      supabase
        .from("work_item_assignees")
        .select("work_item_id, resource_id")
        .eq("project_id", projectId),
      supabase.from("sprints").select("*").eq("project_id", projectId).order("start_date"),
      supabase
        .from("sprint_commitments")
        .select("sprint_id, work_item_id, units_at_start, added_after_start, removed_at")
        .eq("project_id", projectId),
      supabase.from("holiday_dates").select("date, name").eq("organisation_id", orgId),
      listPeople(orgId),
    ]);
  if (settings.error) unwrap(settings, "Loading delivery settings");
  const settingsRow = settings.data;
  const s = settingsFrom(settingsRow);
  const bucketName = new Map(
    unwrap(buckets, "Loading buckets").map((row) => [row.id, row.name] as const),
  );
  const personName = new Map(people.map((person) => [person.id, person.name] as const));
  const firstAssignee = new Map<string, string>();
  for (const row of unwrap(assignees, "Loading assignees")) {
    const name = personName.get(row.resource_id);
    if (name && !firstAssignee.has(row.work_item_id)) firstAssignee.set(row.work_item_id, name);
  }
  const workItems = unwrap(items, "Loading the backlog")
    .map((row): WorkItem => ({
      id: row.id,
      title: row.title,
      itemType: row.item_type as ItemType,
      workstream: (row.bucket_id && bucketName.get(row.bucket_id)) || "Unassigned",
      estimateUnits: estimateOf(s.workUnit, row),
      statusId: row.status,
      sprintId: row.sprint_id,
      assignee: firstAssignee.get(row.id),
      backlogRank: Number(row.backlog_rank),
      createdAt: row.created_at.slice(0, 10),
      doneAt: row.done_at ? row.done_at.slice(0, 10) : null,
      updatedAt: row.updated_at,
    }))
    .sort(byRank);
  const estimateDefaults =
    settingsRow?.estimate_defaults &&
    typeof settingsRow.estimate_defaults === "object" &&
    !Array.isArray(settingsRow.estimate_defaults)
      ? (settingsRow.estimate_defaults as Partial<Record<ItemType, number>>)
      : {};
  return {
    projectId,
    settings: s,
    settingsSaved: Boolean(settingsRow),
    settingsUpdatedAt: settingsRow?.updated_at ?? null,
    closures: closuresFrom(unwrap(holidays, "Loading closure days")),
    statuses: statusesFor(workItems),
    items: workItems,
    sprints: unwrap(sprints, "Loading sprints").map(sprintFrom),
    commitments: unwrap(commitments, "Loading sprint commitments")
      .filter((row) => !row.removed_at)
      .map((row) => ({
        sprintId: row.sprint_id,
        workItemId: row.work_item_id,
        unitsAtStart: Number(row.units_at_start),
        addedAfterStart: row.added_after_start,
      })),
    events: [],
    estimateDefaults,
    justifications: [],
  };
}

// ---------- writes ----------

/** A new backlog item at the end of the backlog, with the type's default estimate if set. */
export function addItem(d: ProjectDelivery, title: string) {
  const unit = d.settings.workUnit;
  const itemType: WorkItemType = unit === "tasks" ? "task" : "story";
  const estimate = d.estimateDefaults[itemType];
  const lastRank = Math.max(0, ...d.items.map((i) => i.backlogRank));
  return insertRow(
    "work_items",
    {
      project_id: d.projectId,
      title,
      item_type: itemType,
      status: BACKLOG_STATUS,
      backlog_rank: lastRank + 1,
      ...(unit !== "tasks" && estimate != null && { [estimateColumn(unit)]: estimate }),
    },
    "Adding the work item",
  );
}

export interface ItemPatch {
  statusId?: string;
  estimateUnits?: number | null;
  sprintId?: string | null;
  backlogRank?: number;
}

export function updateItem(d: ProjectDelivery, item: WorkItem, patch: ItemPatch) {
  const fields: Database["public"]["Tables"]["work_items"]["Update"] = {};
  if (patch.statusId !== undefined) fields.status = patch.statusId as WorkItemStatus;
  if (patch.estimateUnits !== undefined && d.settings.workUnit !== "tasks")
    fields[estimateColumn(d.settings.workUnit)] = patch.estimateUnits;
  if (patch.sprintId !== undefined) fields.sprint_id = patch.sprintId;
  if (patch.backlogRank !== undefined) fields.backlog_rank = patch.backlogRank;
  return updateRow("work_items", item.id, fields, {
    context: `Saving "${item.title}"`,
    lastSeen: item.updatedAt,
  });
}

/** Soft delete, as everywhere else for work items. */
export const deleteItem = (item: WorkItem) =>
  updateRow(
    "work_items",
    item.id,
    { deleted_at: new Date().toISOString() },
    { context: `Deleting "${item.title}"`, lastSeen: item.updatedAt },
  );

export function saveSettings(d: ProjectDelivery, patch: Partial<DeliverySettings>) {
  const next = { ...d.settings, ...patch };
  const fields = {
    approach: next.approach,
    work_unit: next.workUnit,
    sprint_length_days: next.sprintLengthDays,
    baseline_scope: next.baselineScope,
    baseline_start: next.baselineStart,
    baseline_periods: next.baselinePeriods,
    rag_tolerance_days: next.ragToleranceDays,
    plan_velocity: next.planVelocity ?? null,
  };
  return d.settingsSaved
    ? updateRow("project_delivery_settings", d.projectId, fields, {
        context: "Saving delivery settings",
        lastSeen: d.settingsUpdatedAt,
      })
    : insertRow(
        "project_delivery_settings",
        { project_id: d.projectId, ...fields },
        "Saving delivery settings",
      );
}

/** A planned sprint starting the day after the last one. */
export function createSprint(d: ProjectDelivery) {
  const plan = nextSprintPlan(d);
  return insertRow(
    "sprints",
    {
      project_id: d.projectId,
      name: plan.name,
      start_date: plan.start,
      end_date: plan.end,
      capacity_units: plan.capacityUnits,
    },
    "Planning a sprint",
  );
}

export interface SprintPatch {
  name?: string;
  goal?: string;
  start?: string;
  end?: string;
  capacityUnits?: number | null;
}

export function updateSprint(sprint: Sprint, patch: SprintPatch) {
  const fields: Database["public"]["Tables"]["sprints"]["Update"] = {};
  if (patch.name !== undefined) fields.name = patch.name;
  if (patch.goal !== undefined) fields.goal = patch.goal || null;
  if (patch.start !== undefined) fields.start_date = patch.start;
  if (patch.end !== undefined) fields.end_date = patch.end;
  if (patch.capacityUnits !== undefined) fields.capacity_units = patch.capacityUnits;
  return updateRow("sprints", sprint.id, fields, {
    context: `Saving ${sprint.name}`,
    lastSeen: sprint.updatedAt,
  });
}

/** Only a sprint that hasn't started can be deleted; its items return to the backlog. */
export const deleteSprint = (sprint: Sprint) =>
  deleteRows("sprints", [sprint.id], `Deleting ${sprint.name}`);

export async function startSprint(sprint: Sprint) {
  unwrap(await supabase.rpc("start_sprint", { p_sprint: sprint.id }), `Starting ${sprint.name}`);
}

/**
 * Close the active sprint. Unfinished items go to the next planned sprint ("next", planning one
 * when there is none) or back to the backlog.
 */
export async function closeSprint(d: ProjectDelivery, sprint: Sprint, carry: "next" | "backlog") {
  let target: string | null = null;
  if (carry === "next") {
    const next = d.sprints
      .filter((s) => s.status === "planned")
      .sort((a, b) => a.start.localeCompare(b.start))[0];
    target = next ? next.id : (await createSprint(d)).id;
  }
  unwrap(
    await supabase.rpc("close_sprint", {
      p_sprint: sprint.id,
      ...(target && { p_carry_to: target }),
    }),
    `Closing ${sprint.name}`,
  );
}
