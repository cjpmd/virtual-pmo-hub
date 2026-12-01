import { describe, expect, it } from "vitest";
import { valueTone, type SummaryMetric } from "@/services/overview";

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
