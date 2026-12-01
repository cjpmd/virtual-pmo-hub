// Forecast ranges for the overview charts (build plan 1.10), worked out in the database by
// public.get_forecast_ranges: the upper edge has every open item landing on its forecast date,
// the lower edge has it landing late by its project's average slip (at least 7 days). Nothing
// here calculates a forecast; it only reshapes the rows for the charts.
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./service-error";

/** The series the database gives a range for. */
export type RangeSeries = "milestones" | "tasks" | "spend" | "capabilities" | "outcomes";

export interface ForecastRange {
  /** % of the plan total, for the progress chart. */
  low: number;
  high: number;
  /** Counts (money for spend), for the delivery profiles. */
  countLow: number;
  countHigh: number;
  total: number;
}

/** series → month (YYYY-MM) → range. Only months after the current one appear. */
export type ForecastRanges = Partial<Record<RangeSeries, Record<string, ForecastRange>>>;

export interface ForecastRangeQuery {
  orgId: string;
  projectIds: string[];
  /** Last month (YYYY-MM) to return. */
  toMonth: string;
  /** fy: the current financial year is the plan (portfolio chart); life: everything. */
  scope: "fy" | "life";
  /** Portfolio capabilities and outcomes: only these programmes (null = all). */
  programmeIds?: string[] | null;
}

export interface ForecastRangeRow {
  series: string;
  period_month: string;
  forecast_low: number;
  forecast_high: number;
  count_low: number;
  count_high: number;
  total: number;
}

const SERIES = new Set<string>(["milestones", "tasks", "spend", "capabilities", "outcomes"]);

/** Rows from get_forecast_ranges keyed by series and month. */
export function toForecastRanges(rows: ForecastRangeRow[]): ForecastRanges {
  const out: ForecastRanges = {};
  for (const row of rows) {
    if (!SERIES.has(row.series)) continue;
    const series = row.series as RangeSeries;
    (out[series] ??= {})[row.period_month.slice(0, 7)] = {
      low: Number(row.forecast_low),
      high: Number(row.forecast_high),
      countLow: Number(row.count_low),
      countHigh: Number(row.count_high),
      total: Number(row.total),
    };
  }
  return out;
}

export async function getForecastRanges(query: ForecastRangeQuery): Promise<ForecastRanges> {
  if (!query.projectIds.length) return {};
  const result = await supabase.rpc("get_forecast_ranges", {
    p_org: query.orgId,
    p_project_ids: query.projectIds,
    p_to_month: `${query.toMonth}-01`,
    p_scope: query.scope,
    ...(query.programmeIds ? { p_programme_ids: query.programmeIds } : {}),
  });
  return toForecastRanges(unwrap(result, "Loading forecast ranges"));
}

/** The progress chart's ranges: series → month → [low, high] in % of plan. */
export function chartRanges(
  ranges: ForecastRanges | undefined,
): Partial<Record<RangeSeries, Record<string, [number, number]>>> | undefined {
  if (!ranges) return undefined;
  const out: Partial<Record<RangeSeries, Record<string, [number, number]>>> = {};
  for (const [series, months] of Object.entries(ranges) as Array<
    [RangeSeries, Record<string, ForecastRange>]
  >)
    out[series] = Object.fromEntries(
      Object.entries(months).map(([month, range]) => [month, [range.low, range.high]]),
    );
  return out;
}

/** The delivery profiles' band: month → [low, high] milestone counts. */
export function milestoneCountRanges(
  ranges: ForecastRanges | undefined,
): Record<string, [number, number]> | undefined {
  const months = ranges?.milestones;
  if (!months) return undefined;
  return Object.fromEntries(
    Object.entries(months).map(([month, range]) => [month, [range.countLow, range.countHigh]]),
  );
}
