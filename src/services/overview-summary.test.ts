import { describe, expect, it } from "vitest";
import { forecastVsBudget, spendShare, valueTone, type SummaryMetric } from "@/services/overview";

const metric = (over: Partial<SummaryMetric>): SummaryMetric => ({
  key: "budget",
  label: "x",
  unit: "count",
  value: 0,
  change: null,
  ...over,
});

describe("valueTone", () => {
  it("colours overspend red, and only overspend", () => {
    expect(valueTone(metric({ key: "variance", detail: { text: "over", tone: "bad" } }))).toBe(
      "bad",
    );
    expect(valueTone(metric({ key: "variance", detail: { text: "under", tone: "good" } }))).toBe(
      "neutral",
    );
  });
  it("colours report-vs-data gaps amber when there are any", () => {
    expect(valueTone(metric({ key: "gaps", value: 12 }))).toBe("warn");
    expect(valueTone(metric({ key: "gaps", value: 0 }))).toBe("neutral");
  });
  it("leaves on track neutral (thresholds belong in the database)", () => {
    expect(valueTone(metric({ key: "onTrack", unit: "ratio", value: 0, of: 11 }))).toBe("neutral");
  });
});

describe("forecastVsBudget and spendShare", () => {
  const strip = (forecast: number, spend = 50): SummaryMetric[] => [
    metric({ key: "budget", unit: "money", value: 100 }),
    metric({ key: "forecast", unit: "money", value: forecast }),
    metric({ key: "spend", unit: "money", value: spend }),
  ];
  it("says how far the forecast is over or under the approved budget", () => {
    expect(forecastVsBudget(strip(130))).toEqual({
      budget: 100,
      difference: 30,
      direction: "over",
    });
    expect(forecastVsBudget(strip(80))).toEqual({
      budget: 100,
      difference: 20,
      direction: "under",
    });
    expect(forecastVsBudget(strip(100))?.direction).toBe("on");
    expect(forecastVsBudget([metric({ key: "budget", value: 1 })])).toBeNull();
  });
  it("gives spend as a capped share of budget, or null without a budget", () => {
    expect(spendShare(strip(100, 59))).toBe(59);
    expect(spendShare(strip(100, 140))).toBe(100);
    expect(
      spendShare([metric({ key: "budget", value: 0 }), metric({ key: "spend", value: 5 })]),
    ).toBeNull();
  });
});
