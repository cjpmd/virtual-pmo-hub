// Chart rows for the sprint reports. Since 3.3 every figure (burn-up actuals, the forecast line
// and its range, the burndown and its ideal line) comes from the database
// (services/sprint-reports.ts); this only labels the rows for the charts.
import type { BurnUpPoint, BurndownRow } from "@/services/sprint-reports";
import { toDate } from "@/services/sprints";
import { fmt } from "./shared";

export interface BurnRow {
  label: string;
  period: number;
  scope?: number | undefined;
  done?: number | undefined;
  planned: number;
  forecast?: number | undefined;
  forecastScope?: number | undefined;
  cone?: number[] | undefined;
}

export function burnRows(points: BurnUpPoint[]): BurnRow[] {
  return points.map((p) => ({
    label: fmt(toDate(p.date)),
    period: p.period,
    planned: p.planned,
    scope: p.scope,
    done: p.done,
    forecast: p.forecast,
    forecastScope: p.forecastScope,
    cone: p.coneLow !== undefined && p.coneHigh !== undefined ? [p.coneLow, p.coneHigh] : undefined,
  }));
}

export interface BurndownChartRow {
  label: string;
  ideal: number;
  remaining?: number | undefined;
  added?: number | undefined;
}

export const burndownRows = (rows: BurndownRow[]): BurndownChartRow[] =>
  rows.map((r) => ({
    label: fmt(toDate(r.day)),
    ideal: r.ideal,
    remaining: r.remaining,
    added: r.added,
  }));

/** The last period with actuals (where "Today" is drawn). */
export const lastActualRow = (rows: BurnRow[]) => rows.filter((r) => r.done !== undefined).at(-1);
