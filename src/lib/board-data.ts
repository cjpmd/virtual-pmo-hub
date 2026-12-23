import type { BoardColumn, BoardRow } from "@/components/board-workspace";
import type { Task } from "@/data/types";
import { fromIsoDate, toIsoDate } from "@/lib/format";
import type { IssueItem, RiskItem } from "@/services/project-records";
import { daysFromToday } from "@/lib/today";
import { getLifecyclePhases } from "@/services/gates";
/** Project board columns; phase options are the organisation's lifecycle, read when called. */
export const projectColumns = (): BoardColumn[] => [
  { key: "title", label: "Project", type: "text", editable: true, summary: "count", width: 260 },
  { key: "programme", label: "Programme", type: "text", width: 230 },
  { key: "people", label: "Project manager", type: "people", editable: true },
  {
    key: "stage",
    label: "Phase",
    type: "status",
    editable: true,
    options: getLifecyclePhases().map((phase) => phase.name),
    width: 200,
  },
  { key: "tier", label: "Tier", type: "text" },
  { key: "projectOfficer", label: "Project officer", type: "text" },
  {
    key: "state",
    label: "State",
    type: "status",
    editable: true,
    options: ["Proposed", "Active", "On Hold", "Closed"],
  },
  {
    key: "priority",
    label: "Priority",
    type: "priority",
    editable: true,
    options: ["Low", "Moderate", "High", "Critical"],
  },
  {
    key: "status",
    label: "Overall",
    type: "status",
    options: ["On Track", "At Risk", "Off Track", "Not Set"],
    summary: "rag",
  },
  { key: "scheduleHealth", label: "Schedule", type: "status", summary: "rag" },
  { key: "financialHealth", label: "Financial", type: "status", summary: "rag" },
  { key: "effortHealth", label: "Effort", type: "status", summary: "rag" },
  { key: "issueHealth", label: "Issues", type: "status", summary: "rag" },
  { key: "finish", label: "Finish", type: "date", editable: true },
  { key: "budget", label: "Budget", type: "number", unit: "currency", summary: "sum" },
  { key: "actual", label: "Actual", type: "number", unit: "currency", summary: "sum" },
  { key: "forecast", label: "Forecast", type: "number", unit: "currency", summary: "sum" },
  { key: "variance", label: "Variance", type: "number", unit: "currency", summary: "sum" },
  { key: "activeRisks", label: "Active risks", type: "number", summary: "sum" },
  { key: "activeIssues", label: "Active issues", type: "number", summary: "sum" },
  { key: "taskSource", label: "Task source", type: "tags" },
  { key: "collections", label: "Collections", type: "tags" },
  { key: "nextMilestone", label: "Next milestone", type: "text", width: 220 },
  { key: "lastReport", label: "Last status report", type: "date" },
];
export const taskColumns: BoardColumn[] = [
  { key: "title", label: "Task", type: "text", editable: true, summary: "count", width: 280 },
  { key: "deliveryStatus", label: "Status", type: "status", summary: "rag" },
  { key: "people", label: "Assignees", type: "people", editable: true },
  { key: "start", label: "Start", type: "date", editable: true },
  { key: "finish", label: "Finish", type: "date", editable: true },
  { key: "timeline", label: "Timeline", type: "timeline" },
  {
    key: "progress",
    label: "Progress",
    type: "progress",
    editable: true,
    summary: "average",
    unit: "%",
  },
  {
    key: "priority",
    label: "Priority",
    type: "priority",
    editable: true,
    options: ["Low", "Moderate", "High", "Critical"],
  },
  { key: "tags", label: "Bucket", type: "tags" },
  { key: "dependencies", label: "Dependencies", type: "dependency" },
  { key: "formula", label: "Checklist", type: "formula" },
];
const fromToday = (value: string) => daysFromToday(toIsoDate(value)) ?? 0;
const delivery = (task: Task) =>
  task.percentComplete === 100
    ? "Completed"
    : fromToday(task.finish) < 0
      ? "Overdue"
      : fromToday(task.start) > 0
        ? "Future"
        : "On Track";
export const tasksToRows = (tasks: Task[]): BoardRow[] =>
  tasks.map((task) => ({
    id: task.id,
    title: task.title,
    deliveryStatus: delivery(task),
    status: task.bucket,
    people: task.assignees,
    start: task.start,
    finish: task.finish,
    baselineFinish: task.finish,
    timeline: "",
    progress: task.percentComplete,
    priority: task.priority,
    tags: [task.bucket],
    dependencies: task.dependencies,
    formula: `${task.checklistCount} items`,
    complete: task.percentComplete === 100,
    isMilestone: task.isMilestone,
    group: task.bucket,
  }));
export const riskColumns: BoardColumn[] = [
  { key: "title", label: "Risk", type: "text", editable: true, summary: "count", width: 280 },
  { key: "status", label: "Status", type: "status", editable: true, options: ["Open", "Closed"] },
  { key: "people", label: "Owner", type: "people", editable: true },
  {
    key: "probability",
    label: "Probability",
    type: "number",
    summary: "average",
    panelEditable: true,
    required: true,
    min: 1,
    max: 5,
  },
  {
    key: "impact",
    label: "Impact",
    type: "number",
    summary: "average",
    panelEditable: true,
    required: true,
    min: 1,
    max: 5,
  },
  { key: "number", label: "Score", type: "number", summary: "average" },
  {
    key: "response",
    label: "Response",
    type: "status",
    editable: true,
    options: ["Avoid", "Reduce", "Transfer", "Accept"],
  },
  { key: "finish", label: "Review", type: "date", editable: true },
  { key: "formula", label: "Band", type: "formula" },
];
/** An owner's name from the people map, or "Unassigned" (GL-21a: replaces the prototype adapters). */
export const ownerNameFrom =
  (names: ReadonlyMap<string, string>) =>
  (id: string | null): string =>
    (id && names.get(id)) || "Unassigned";
/** Risk register rows, built from the database records (services/project-records.ts). */
export const risksToRows = (
  risks: readonly RiskItem[],
  ownerName: (id: string | null) => string,
): BoardRow[] =>
  risks.map((risk) => ({
    id: risk.id,
    title: risk.title,
    status: risk.status,
    people: [ownerName(risk.ownerId)],
    probability: risk.probability,
    impact: risk.impact,
    number: risk.score,
    response: risk.response,
    finish: fromIsoDate(risk.reviewDate),
    formula: risk.score >= 15 ? "Critical" : risk.score >= 8 ? "Elevated" : "Low",
    group: risk.status,
  }));
export const issueColumns: BoardColumn[] = [
  { key: "title", label: "Issue", type: "text", editable: true, summary: "count", width: 280 },
  { key: "status", label: "Status", type: "status", editable: true, options: ["Open", "Closed"] },
  { key: "people", label: "Owner", type: "people", editable: true },
  {
    key: "priority",
    label: "Severity",
    type: "priority",
    editable: true,
    options: ["Low", "Medium", "High"],
  },
  { key: "finish", label: "Due", type: "date", editable: true },
];
/** Issue register rows, built from the database records (services/project-records.ts). */
export const issuesToRows = (
  issues: readonly IssueItem[],
  ownerName: (id: string | null) => string,
): BoardRow[] =>
  issues.map((issue) => ({
    id: issue.id,
    title: issue.title,
    status: issue.status,
    people: [ownerName(issue.ownerId)],
    priority: issue.severity,
    finish: fromIsoDate(issue.dueDate),
    group: issue.status,
  }));
