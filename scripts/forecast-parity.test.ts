import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CASES_PATH, buildCases, casesText } from "./forecast-parity";

describe("forecast parity cases", () => {
  it("are up to date with services/forecast.ts (run npx tsx scripts/forecast-parity.ts)", () => {
    expect(readFileSync(CASES_PATH, "utf8")).toBe(casesText());
  });
  it("cover every outcome the engine can give", () => {
    const statuses = new Set(buildCases().map((c) => c.expected["deliveryStatus"]));
    for (const status of [
      "insufficient_evidence",
      "on_track",
      "recovering",
      "recovering_late",
      "slipping",
      "not_converging",
    ])
      expect(statuses).toContain(status);
    const rags = new Set(buildCases().map((c) => c.expected["evidencedRag"]));
    for (const rag of ["Grey", "Green", "Amber", "Red"]) expect(rags).toContain(rag);
  });
});
