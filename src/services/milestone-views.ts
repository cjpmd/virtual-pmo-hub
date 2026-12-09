/**
 * Which milestones the portfolio overview's Milestones card lists in each view. Status and slip
 * come from v_milestones (the database); this only picks and orders rows for display.
 */
import type { MilestoneItem } from "./project-records";

export type MilestoneView = "coming" | "recent" | "slipped";
/** Days ahead to look in Coming up and Slipped; null is no limit. */
export type MilestoneHorizon = number | null;

export const RECENT_DAYS = 30;
export const VIEW_LIMIT = 8;

const DAY = 86_400_000;
const dayOf = (iso: string) => Math.floor(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);

const isOpen = (item: MilestoneItem) => item.status !== "Completed" && !item.actualDate;

/** Open and past its forecast date (or marked overdue by the database). */
export function isMissed(item: MilestoneItem, today: string): boolean {
  return isOpen(item) && (item.status === "Overdue" || item.forecastDate < today);
}

function withinHorizon(item: MilestoneItem, today: string, horizon: MilestoneHorizon) {
  return horizon === null || dayOf(item.forecastDate) <= dayOf(today) + horizon;
}

/** Open milestones not yet past their forecast, soonest first. */
export function comingUp<T extends MilestoneItem>(
  items: T[],
  today: string,
  horizon: MilestoneHorizon,
  limit = VIEW_LIMIT,
): T[] {
  return items
    .filter((item) => isOpen(item) && !isMissed(item, today) && withinHorizon(item, today, horizon))
    .sort((a, b) => a.forecastDate.localeCompare(b.forecastDate) || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/**
 * Delivered in the last 30 days, plus every open milestone past its forecast date, most recent
 * first (missed ones by their forecast date).
 */
export function recent<T extends MilestoneItem>(
  items: T[],
  today: string,
  limit = VIEW_LIMIT,
): T[] {
  const from = dayOf(today) - RECENT_DAYS;
  const date = (item: T) => item.actualDate ?? item.forecastDate;
  return items
    .filter((item) =>
      item.actualDate
        ? dayOf(item.actualDate) >= from && item.actualDate <= today
        : isMissed(item, today),
    )
    .sort((a, b) => date(b).localeCompare(date(a)) || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/** Open milestones forecast later than baseline, largest slip first. */
export function slipped<T extends MilestoneItem>(
  items: T[],
  today: string,
  horizon: MilestoneHorizon,
  limit = VIEW_LIMIT,
): T[] {
  return items
    .filter((item) => isOpen(item) && item.slipDays > 0 && withinHorizon(item, today, horizon))
    .sort((a, b) => b.slipDays - a.slipDays)
    .slice(0, limit);
}

/** The view the card opens on: Slipped when anything has slipped, else Coming up. */
export function defaultMilestoneView(
  items: MilestoneItem[],
  today: string,
  horizon: MilestoneHorizon,
): MilestoneView {
  return slipped(items, today, horizon, 1).length ? "slipped" : "coming";
}

/** Days a missed milestone is past its forecast date (0 when it isn't missed). */
export function daysOverdue(item: MilestoneItem, today: string): number {
  return isMissed(item, today) ? Math.max(0, dayOf(today) - dayOf(item.forecastDate)) : 0;
}
