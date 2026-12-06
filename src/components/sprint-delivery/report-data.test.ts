import { describe, expect, it } from "vitest";
import type { BurnUpPoint } from "@/services/sprint-reports";
import { burndownRows, burnRows, lastActualRow } from "./report-data";

// The figures are the database's (supabase/tests/sprint_reports.sql); this checks the labelling.
const points: BurnUpPoint[] = [
  { period: 0, date: "2026-11-02", planned: 0, scope: 30, done: 0 },
  {
    period: 1,
    date: "2026-11-16",
    planned: 5,
    scope: 30,
    done: 5,
    forecast: 5,
    forecastScope: 30,
    coneLow: 5,
    coneHigh: 5,
  },
  {
    period: 2,
    date: "2026-11-30",
    planned: 10,
    forecast: 10,
    forecastScope: 31,
    coneLow: 8,
    coneHigh: 12,
  },
];

describe("burnRows", () => {
  const rows = burnRows(points);
  it("keeps the database's figures and labels each period end", () => {
    expect(rows.map((r) => r.period)).toEqual([0, 1, 2]);
    expect(rows[2]).toMatchObject({ planned: 10, forecast: 10, forecastScope: 31, cone: [8, 12] });
    expect(rows[2]?.done).toBeUndefined();
    expect(rows[0]?.cone).toBeUndefined();
  });
  it("finds the last period with actuals", () => {
    expect(lastActualRow(rows)?.period).toBe(1);
  });
});

describe("burndownRows", () => {
  it("keeps remaining only where the database gave it", () => {
    const rows = burndownRows([
      { day: "2026-12-01", ideal: 5, remaining: 5 },
      { day: "2026-12-02", ideal: 0 },
    ]);
    expect(rows[0]?.remaining).toBe(5);
    expect(rows[1]?.remaining).toBeUndefined();
  });
});
