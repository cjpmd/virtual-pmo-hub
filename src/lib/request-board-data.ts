// Portfolio requests board: its columns and the column → field mapping the board uses to write
// edits. Every column marked editable or panelEditable must be mapped here, or its input is lost.
import type { BoardColumn, BoardRow } from "@/components/board-workspace";
import type { Priority, ProjectRequest } from "@/data/types";
import type { Person } from "@/services/hierarchy";
import type { RequestInput } from "@/services/requests";

export const requestColumns: BoardColumn[] = [
  { key: "title", label: "Request", type: "text", editable: true, summary: "count", width: 260 },
  {
    key: "status",
    label: "State",
    type: "status",
    editable: true,
    options: ["New", "In Review", "On Hold", "Approved", "Rejected"],
  },
  { key: "people", label: "Requester", type: "people", editable: true },
  { key: "sponsor", label: "Sponsor", type: "people", editable: true },
  {
    key: "number",
    label: "Whole-life cost",
    type: "number",
    unit: "currency",
    summary: "sum",
    panelEditable: true,
    min: 0,
  },
  { key: "rawBenefit", label: "Raw benefit", type: "number", unit: "currency", summary: "sum" },
  {
    key: "adjustedBenefit",
    label: "Adjusted benefit",
    type: "number",
    unit: "currency",
    summary: "sum",
  },
  { key: "ratio", label: "Adjusted BCR", type: "text" },
  { key: "payback", label: "Payback", type: "text" },
  {
    key: "alignment",
    label: "Strategic alignment",
    type: "progress",
    summary: "average",
    panelEditable: true,
    min: 0,
    max: 100,
  },
  {
    key: "priority",
    label: "Priority",
    type: "priority",
    editable: true,
    options: ["Low", "Moderate", "High", "Critical"],
  },
  { key: "tags", label: "Themes", type: "tags", panelEditable: true },
  { key: "formula", label: "Priority score", type: "formula" },
];

const statuses: ProjectRequest["status"][] = [
  "New",
  "In Review",
  "On Hold",
  "Approved",
  "Rejected",
];
const priorities: Priority[] = ["Low", "Moderate", "High", "Critical"];

/** Board column key → request field. Undefined while a value isn't valid yet. */
export function requestInputFromBoard(
  patch: Partial<BoardRow>,
  people: Person[],
): RequestInput | undefined {
  const input: RequestInput = {};
  const personId = (value: unknown) => {
    const name = Array.isArray(value) ? value[0] : value;
    if (!name) return null;
    return people.find((person) => person.name === name)?.id;
  };
  if (typeof patch.title === "string") {
    if (!patch.title.trim()) return undefined;
    input.title = patch.title;
  }
  if (
    typeof patch.status === "string" &&
    statuses.includes(patch.status as ProjectRequest["status"])
  )
    input.status = patch.status as ProjectRequest["status"];
  if (typeof patch["priority"] === "string" && priorities.includes(patch["priority"] as Priority))
    input.priority = patch["priority"] as Priority;
  if (patch.people !== undefined) {
    const id = personId(patch.people);
    if (id === undefined) return undefined;
    input.requesterId = id;
  }
  if (patch["sponsor"] !== undefined) {
    const id = personId(patch["sponsor"]);
    if (id === undefined) return undefined;
    input.sponsorId = id;
  }
  if (patch["number"] === null) input.wholeLifeCost = null;
  else if (typeof patch["number"] === "number") input.wholeLifeCost = patch["number"];
  if (patch["alignment"] === null) input.alignment = null;
  else if (typeof patch["alignment"] === "number") input.alignment = patch["alignment"];
  if (Array.isArray(patch.tags)) input.themes = patch.tags.map(String);
  return input;
}
