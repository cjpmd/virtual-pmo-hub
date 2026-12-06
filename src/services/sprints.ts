import { todayIso } from "@/lib/today";
import { addDays } from "./forecast";

/** Sprint delivery: the shapes the Delivery screens use and pure helpers over them. The data
 *  comes from Supabase (services/sprint-delivery.ts, work package 3.2); nothing here stores
 *  anything. Counting follows the database (docs/sql/3-1-sprints.sql): a missing estimate counts
 *  0, cancelled and deleted items are out of scope. The forecast, burn-up, burndown and
 *  velocity are worked out in the database (services/sprint-reports.ts, 3.3), never here. */

export type DeliveryApproach = "agile" | "waterfall" | "hybrid";
export type WorkUnit = "points" | "tasks" | "effort_hours";
export type ItemType = "story" | "task" | "bug" | "spike" | "milestone_task";
export type StatusCategory = "todo" | "wip" | "done";
export interface ProjectStatus {
  id: string;
  name: string;
  category: StatusCategory;
  sortOrder: number;
}
export interface WorkItem {
  id: string;
  title: string;
  itemType: ItemType;
  workstream: string;
  estimateUnits: number | null;
  statusId: string;
  sprintId: string | null;
  milestoneId?: string | undefined;
  assignee?: string | undefined;
  backlogRank: number;
  createdAt: string;
  doneAt: string | null;
  deletedAt?: string;
  /** The row's updated_at, for the write helper's concurrency check. */
  updatedAt: string | null;
}
export interface Sprint {
  id: string;
  name: string;
  goal: string;
  start: string;
  end: string;
  status: "planned" | "active" | "closed";
  capacityUnits: number;
  committedUnits?: number;
  completedUnits?: number;
  addedUnits?: number;
  removedUnits?: number;
  closedAt?: string;
  updatedAt: string | null;
}
export interface Commitment {
  sprintId: string;
  workItemId: string;
  unitsAtStart: number;
  addedAfterStart: boolean;
}
export interface WorkItemEvent {
  id: string;
  workItemId: string;
  field: "status" | "estimate" | "sprint" | "created" | "deleted";
  oldValue: string;
  newValue: string;
  changedBy: string;
  changedAt: string;
}
export interface DeliverySettings {
  approach: DeliveryApproach;
  workUnit: WorkUnit;
  sprintLengthDays: number;
  baselineScope: number;
  baselineStart: string;
  baselinePeriods: number;
  ragToleranceDays: number;
  planVelocity?: number | undefined;
}
export interface Justification {
  date: string;
  text: string;
  by: string;
}
export interface ProjectDelivery {
  /** The project's id (uuid). */
  projectId: string;
  settings: DeliverySettings;
  /** False until someone saves the project's delivery settings (defaults are shown). */
  settingsSaved: boolean;
  settingsUpdatedAt: string | null;
  /** The organisation's holiday dates (Settings › Working time), one day each. */
  closures: NonWorkingPeriod[];
  statuses: ProjectStatus[];
  items: WorkItem[];
  sprints: Sprint[];
  commitments: Commitment[];
  events: WorkItemEvent[];
  estimateDefaults: Partial<Record<ItemType, number>>;
  justifications: Justification[];
}
export interface NonWorkingPeriod {
  id: string;
  name: string;
  start: string;
  end: string;
}

export const TODAY = todayIso();
export const toDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
export const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const today = toDate(TODAY);

/** Work statuses as stored (work_items.status). "Issued" shows only while an item has it;
 *  cancelled items are out of scope and never loaded. */
export const deliveryStatuses: ProjectStatus[] = [
  { id: "issued", name: "Issued", category: "todo", sortOrder: 0 },
  { id: "not_started", name: "To do", category: "todo", sortOrder: 1 },
  { id: "in_progress", name: "In progress", category: "wip", sortOrder: 2 },
  { id: "blocked", name: "Blocked", category: "wip", sortOrder: 3 },
  { id: "done", name: "Done", category: "done", sortOrder: 4 },
];
export const BACKLOG_STATUS = "not_started";
export const defaultSettings = (): DeliverySettings => ({
  approach: "agile",
  workUnit: "points",
  sprintLengthDays: 14,
  baselineScope: 0,
  baselineStart: TODAY,
  baselinePeriods: 1,
  ragToleranceDays: 10,
});

// ---------- derived helpers ----------
export const statusOf = (d: ProjectDelivery, item: WorkItem) =>
  d.statuses.find((s) => s.id === item.statusId) ?? d.statuses[0]!;
export const isDone = (d: ProjectDelivery, item: WorkItem) => statusOf(d, item).category === "done";
/** An item's size in the project's work unit; a missing estimate counts 0, as in the database. */
export function effectiveUnits(d: ProjectDelivery, item: WorkItem) {
  if (d.settings.workUnit === "tasks") return 1;
  return item.estimateUnits ?? 0;
}
export const liveItems = (d: ProjectDelivery) => d.items.filter((i) => !i.deletedAt);
export const unitLabel = (d: ProjectDelivery) =>
  d.settings.workUnit === "points" ? "pts" : d.settings.workUnit === "tasks" ? "tasks" : "hrs";
export const activeSprint = (d: ProjectDelivery) => d.sprints.find((s) => s.status === "active");
export const periodEndDate = (d: ProjectDelivery, k: number) =>
  addDays(toDate(d.settings.baselineStart), k * d.settings.sprintLengthDays);

export function sprintUnits(d: ProjectDelivery, sprintId: string) {
  return liveItems(d)
    .filter((i) => i.sprintId === sprintId)
    .reduce((s, i) => s + effectiveUnits(d, i), 0);
}

/** A backlog rank that places an item before `next` and after `previous` (either may be missing). */
export function rankBetween(previous: number | undefined, next: number | undefined) {
  if (previous === undefined && next === undefined) return 0;
  if (previous === undefined) return next! - 1;
  if (next === undefined) return previous + 1;
  return (previous + next) / 2;
}

/** Backlog order: by rank, then by when the item was created. */
export const byRank = (a: WorkItem, b: WorkItem) =>
  a.backlogRank - b.backlogRank || a.createdAt.localeCompare(b.createdAt);

/** Where `moving` lands when dropped in front of `beforeId` (null = the end) in `list`. */
export function rankForMove(list: WorkItem[], movingId: string, beforeId: string | null) {
  const ordered = [...list].sort(byRank).filter((i) => i.id !== movingId);
  const index = beforeId ? ordered.findIndex((i) => i.id === beforeId) : ordered.length;
  const at = index < 0 ? ordered.length : index;
  return rankBetween(ordered[at - 1]?.backlogRank, ordered[at]?.backlogRank);
}

/** Name and dates for the next sprint: the day after the last one, one sprint length long. */
export function nextSprintPlan(d: ProjectDelivery) {
  const last = [...d.sprints].sort((a, b) => a.end.localeCompare(b.end)).at(-1);
  const start = last ? addDays(toDate(last.end), 1) : today;
  let number = d.sprints.length + 1;
  const names = new Set(d.sprints.map((s) => s.name));
  while (names.has(`Sprint ${number}`)) number += 1;
  return {
    name: `Sprint ${number}`,
    start: toIso(start),
    end: toIso(addDays(start, Math.max(1, d.settings.sprintLengthDays) - 1)),
    capacityUnits: last?.capacityUnits ?? null,
  };
}

/** Statuses to offer for this project's items: "Issued" only while an item has it. */
export const statusesFor = (items: Pick<WorkItem, "statusId">[]) =>
  deliveryStatuses.filter((s) => s.id !== "issued" || items.some((i) => i.statusId === "issued"));
