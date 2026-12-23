import { describe, expect, it } from "vitest";
import { midSentence } from "./sector-packs";

describe("midSentence", () => {
  it("lowers ordinary words and keeps initialisms", () => {
    expect(midSentence("Savings scheme")).toBe("savings scheme");
    expect(midSentence("CIP scheme")).toBe("CIP scheme");
    expect(midSentence("BAF risk")).toBe("BAF risk");
    expect(midSentence("QIA / EqIA")).toBe("QIA / EqIA");
  });
});
