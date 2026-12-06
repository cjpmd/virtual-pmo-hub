// Sprint reports and the evidence-based forecast, worked out in the database (work package 3.3,
// docs/sql/3-3-sprint-forecast.sql). Nothing here forecasts: it reads get_sprint_forecast,
// get_sprint_burndown, get_long_blocked_items, v_sprint_velocity and v_project_cumulative_flow
// and gives the screens typed values. services/forecast.ts is the specification the database
// engine is tested against (supabase/tests/forecast_parity.sql).
import { supabase } from "@/integrations/supabase/client";
import type { DeliveryStatus, EvidencedRag, Plausibility, VelocityBasis } from "./forecast";
import { unwrap } from "./service-error";

/** ForecastResult as the database returns it: dates are YYYY-MM-DD strings. */
export interface DbForecast {
  periodsClosed: number;
  doneNow: number;
  scopeNow: number;
  plannedNow: number;
  plannedRate: number;
  gapUnits: number;
  scopeGrowth: number;
  velocity: number;
  velocities: Record<VelocityBasis, number>;
  basis: VelocityBasis;
  recoveryPeriod: number | null;
  recoveryDate: string | null;
  finishPeriod: number | null;
  forecastFinishDate: string | null;
  baselineEndDate: string;
  daysVsBaseline: number | null;
  requiredVelocity: number | null;
  plausibility: Plausibility;
  converging: boolean;
  deliveryStatus: DeliveryStatus;
  evidencedRag: EvidencedRag;
  range: { worst: string | null; likely: string | null; best: string | null };
  explanation: string;
}

export interface ForecastInputSummary {
  baselineStart: string;
  periodLengthDays: number;
  baselinePeriods: number;
  baselineScope: number;
  completed: number[];
  scopeHistory: number[];
  planVelocity?: number;
  ragToleranceDays: number;
}

export interface BurnUpPoint {
  period: number;
  date: string;
  planned: number;
  scope?: number;
  done?: number;
  forecast?: number;
  forecastScope?: number;
  coneLow?: number;
  coneHigh?: number;
}

export interface ForecastTrendPoint {
  date: string;
  finish: string | null;
  rag: EvidencedRag;
  status: DeliveryStatus;
}

export interface SprintForecast {
  /** Null until the project has a baseline (Delivery settings). */
  input: ForecastInputSummary | null;
  forecast: DbForecast | null;
  history: ForecastTrendPoint[];
  burnup: BurnUpPoint[];
}

export interface WhatIf {
  velocity?: number | undefined;
  scopeGrowth?: number | undefined;
}

export async function getSprintForecast(
  projectId: string,
  basis: VelocityBasis = "rolling3",
  whatIf: WhatIf = {},
): Promise<SprintForecast | null> {
  const result = await supabase.rpc("get_sprint_forecast", {
    p_project: projectId,
    p_basis: basis,
    ...(whatIf.velocity !== undefined && { p_velocity: whatIf.velocity }),
    ...(whatIf.scopeGrowth !== undefined && { p_scope_growth: whatIf.scopeGrowth }),
  });
  if (result.error) unwrap(result, "Loading the forecast");
  return (result.data as unknown as SprintForecast | null) ?? null;
}

export interface BurndownRow {
  day: string;
  ideal: number;
  remaining?: number;
  added?: number;
}
export interface SprintBurndown {
  sprintId: string;
  name: string;
  start: string;
  end: string;
  committed: number;
  remaining: number;
  rows: BurndownRow[];
  forecast: {
    rate: number;
    daysLeft: number;
    projectedRemaining: number;
    landDate: string | null;
    willLand: boolean;
  };
}

export async function getSprintBurndown(sprintId: string): Promise<SprintBurndown | null> {
  const result = await supabase.rpc("get_sprint_burndown", { p_sprint: sprintId });
  if (result.error) unwrap(result, "Loading the burndown");
  return (result.data as unknown as SprintBurndown | null) ?? null;
}

export interface VelocityRow {
  sprintId: string;
  name: string;
  start: string;
  committed: number;
  completed: number;
  added: number;
  removed: number;
  sayDo: number | null;
  average: number;
}

export async function listVelocity(projectId: string): Promise<VelocityRow[]> {
  const rows = unwrap(
    await supabase
      .from("v_sprint_velocity")
      .select(
        "sprint_id, name, start_date, committed_units, completed_units, added_units, removed_units, say_do_ratio, rolling_average",
      )
      .eq("project_id", projectId)
      .order("start_date"),
    "Loading velocity",
  );
  return rows.map((row) => ({
    sprintId: row.sprint_id ?? "",
    name: row.name ?? "",
    start: row.start_date ?? "",
    committed: Number(row.committed_units ?? 0),
    completed: Number(row.completed_units ?? 0),
    added: Number(row.added_units ?? 0),
    removed: Number(row.removed_units ?? 0),
    sayDo: row.say_do_ratio === null ? null : Number(row.say_do_ratio),
    average: Number(row.rolling_average ?? 0),
  }));
}

export interface FlowRow {
  date: string;
  todo: number;
  wip: number;
  done: number;
}

/** Cumulative flow from the nightly snapshot (the first row appears the night after setup). */
export async function listCumulativeFlow(projectId: string): Promise<FlowRow[]> {
  const rows = unwrap(
    await supabase
      .from("v_project_cumulative_flow")
      .select("snapshot_date, todo_units, wip_units, done_units")
      .eq("project_id", projectId)
      .order("snapshot_date"),
    "Loading cumulative flow",
  );
  return rows.map((row) => ({
    date: row.snapshot_date ?? "",
    todo: Number(row.todo_units ?? 0),
    wip: Number(row.wip_units ?? 0),
    done: Number(row.done_units ?? 0),
  }));
}

export interface BlockedItem {
  id: string;
  title: string;
  since: string;
  workingDays: number;
}

export async function listLongBlocked(projectId: string, minDays = 10): Promise<BlockedItem[]> {
  const rows = unwrap(
    await supabase.rpc("get_long_blocked_items", { p_project: projectId, p_min_days: minDays }),
    "Loading blocked items",
  );
  return rows.map((row) => ({
    id: row.work_item_id,
    title: row.title,
    since: row.blocked_since,
    workingDays: row.working_days,
  }));
}
