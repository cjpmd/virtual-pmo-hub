/**
 * One rule for a milestone's state and its value label, shared by the portfolio Milestones card
 * and the project Milestone slippage card so the same milestone never reads differently.
 *   delivered  has an actual date (slip = actual − baseline, as v_milestones records it)
 *   overdue    not delivered and its forecast date has passed (or the database says Overdue);
 *              days overdue = today − forecast, in calendar days
 *   slipped    not delivered, not overdue, forecast later than baseline
 *   on time    everything else
 * Overdue wins over slip: a milestone 1 day past an unchanged forecast is overdue, not on time.
 */

const DAY = 86_400_000;
const dayOf = (iso: string) => Math.floor(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);

export interface MilestoneStatusInput {
  forecastDate: string;
  actualDate: string | null;
  /** Slip in days from v_milestones; when missing it's worked out from the dates. */
  slipDays?: number | null | undefined;
  baselineDate?: string | undefined;
  /** The stored status; "Overdue" counts as overdue, "Completed" as not open. */
  status?: string | null | undefined;
}

export type MilestoneStatusKind = "delivered" | "overdue" | "slipped" | "on_time";

export interface MilestoneState {
  kind: MilestoneStatusKind;
  /** Calendar days past the forecast date; 0 unless overdue. */
  overdueDays: number;
  /** Slip against baseline (actual or forecast minus baseline). */
  slipDays: number;
  /** "Overdue 4d", "+9d" or "On time". */
  label: string;
}

const slipOf = (m: MilestoneStatusInput) =>
  m.slipDays ??
  (m.baselineDate ? dayOf(m.actualDate ?? m.forecastDate) - dayOf(m.baselineDate) : 0);

export function milestoneState(m: MilestoneStatusInput, today: string): MilestoneState {
  const slipDays = Math.round(slipOf(m));
  const slipLabel = slipDays > 0 ? `+${slipDays}d` : "On time";
  if (m.actualDate) return { kind: "delivered", overdueDays: 0, slipDays, label: slipLabel };
  const open = m.status !== "Completed";
  if (open && (m.status === "Overdue" || dayOf(m.forecastDate) < dayOf(today))) {
    const overdueDays = Math.max(0, dayOf(today) - dayOf(m.forecastDate));
    return { kind: "overdue", overdueDays, slipDays, label: `Overdue ${overdueDays}d` };
  }
  return { kind: slipDays > 0 ? "slipped" : "on_time", overdueDays: 0, slipDays, label: slipLabel };
}

export const isMilestoneOverdue = (m: MilestoneStatusInput, today: string) =>
  milestoneState(m, today).kind === "overdue";
