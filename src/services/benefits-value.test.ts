import { describe, expect, it } from "vitest";
import type { BenefitPeriod, BenefitView, MeasureView } from "./benefits";
import { getMeasureActualSeries, periodsInUse, targetAt } from "./benefits-value";

const periods: BenefitPeriod[] = Array.from({ length: 12 }, (_, index) => {
  const month = 7 + index * 3;
  const day = (m: number, d: number) => new Date(Date.UTC(2026, m, d)).toISOString().slice(0, 10);
  return { id: `p${index}`, period: `P${index}`, start: day(month, 1), end: day(month + 3, 0) };
});
const measure = {
  baselineValue: 20,
  targetProfile: [16, 12, 8, 4].map((value, index) => ({
    periodId: `p${index}`,
    period: `P${index}`,
    value,
  })),
  records: [
    { periodId: "p1", status: "Validated", actualValue: 13 },
    { periodId: "p5", status: "Submitted", actualValue: 3 },
  ],
} as unknown as MeasureView;
const benefit = (planned: number[], actualAt?: number) =>
  ({
    periodValues: periods.map((period, index) => ({
      periodId: period.id,
      plannedFraction: planned[index] ?? planned.at(-1),
      ...(index === actualAt ? { actualFraction: 1 } : {}),
    })),
  }) as unknown as BenefitView;

describe("targets over several years", () => {
  it("holds the last target, and is the baseline before the first", () => {
    expect(targetAt(measure, periods, "p1")).toBe(12);
    expect(targetAt(measure, periods, "p9")).toBe(4);
    const later = { ...measure, targetProfile: measure.targetProfile.slice(2) };
    expect(targetAt(later, periods, "p0")).toBe(20);
  });

  it("shows a measurement taken after the final target", () => {
    const series = getMeasureActualSeries(measure, periods);
    expect(series.map((point) => point.period)).toEqual(["P0", "P1", "P2", "P3", "P5"]);
    expect(series.at(-1)).toEqual({ period: "P5", target: 4, actual: 3 });
  });

  it("charts up to the last period in use, and at least this year", () => {
    const flat = benefit([0.25, 0.5, 0.75, 1]);
    expect(periodsInUse([flat], periods, "2026-12-26")).toHaveLength(4);
    expect(periodsInUse([], periods, "2026-12-26")).toHaveLength(4);
    expect(periodsInUse([flat], periods, "2027-12-26")).toHaveLength(8);
    expect(
      periodsInUse([flat, benefit([0.25, 0.5, 0.75, 1], 5)], periods, "2026-12-26"),
    ).toHaveLength(6);
    expect(periodsInUse([benefit([0, 0, 0, 0, 0, 0.5, 1])], periods, "2026-12-26")).toHaveLength(7);
    expect(periodsInUse([flat], periods.slice(0, 4), "2026-12-26")).toHaveLength(4);
  });
});
