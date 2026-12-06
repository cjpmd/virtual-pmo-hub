import { formatDate } from "@/lib/format";
import { TODAY, toDate, toIso, type ItemType } from "@/services/sprints";

export const today = toDate(TODAY);
export const fmt = (d: Date | null | undefined) =>
  d ? formatDate(toIso(d).split("-").reverse().join("/")) : "—";
export const itemTypes: ItemType[] = ["story", "task", "bug", "spike", "milestone_task"];
export const selectCls = "h-8 rounded-md border border-input bg-background px-2 text-xs";
/** Views shown today. Reports and Forecast (reports-view.tsx, forecast-view.tsx) return in 3.3,
 *  reading the database's burn-up, velocity and forecast instead of the browser. */
export const views = ["Backlog", "Sprints", "Board"] as const;
export type View = (typeof views)[number];

/** A number from a CommitInput: blank is null, anything unreadable or negative is ignored. */
export function parseUnits(text: string): number | null | undefined {
  if (text.trim() === "") return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
