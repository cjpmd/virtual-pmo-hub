import { describe, expect, it } from "vitest";
import { chartRanges, milestoneCountRanges, toForecastRanges } from "./forecast-ranges";

const row = (series: string, month: string, low: number, high: number, total = 10) => ({
  series,
  period_month: `${month}-01`,
  forecast_low: (100 * low) / total,
  forecast_high: (100 * high) / total,
  count_low: low,
  count_high: high,
  total,
});

describe("forecast ranges", () => {
  const ranges = toForecastRanges([
    row("milestones", "2027-01", 4, 6),
    row("milestones", "2027-02", 7, 9),
    row("spend", "2027-01", 50, 80, 100),
    row("unknown", "2027-01", 1, 2),
  ]);

  it("keys the database rows by series and month, ignoring unknown series", () => {
    expect(Object.keys(ranges)).toEqual(["milestones", "spend"]);
    expect(ranges.milestones?.["2027-02"]).toEqual({
      low: 70,
      high: 90,
      countLow: 7,
      countHigh: 9,
      total: 10,
    });
  });

  it("gives the progress chart percentages and the delivery profile counts", () => {
    expect(chartRanges(ranges)?.spend).toEqual({ "2027-01": [50, 80] });
    expect(milestoneCountRanges(ranges)).toEqual({ "2027-01": [4, 6], "2027-02": [7, 9] });
    expect(chartRanges(undefined)).toBeUndefined();
    expect(milestoneCountRanges({})).toBeUndefined();
  });
});
