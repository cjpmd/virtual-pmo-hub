import { describe, expect, it } from "vitest";
import { newTeamNameProblem } from "./team-name";

describe("newTeamNameProblem (GL-32)", () => {
  it("accepts a new name, tidying spaces", () => {
    expect(newTeamNameProblem("  Corporate   PMO ", ["DTS"])).toBeNull();
  });
  it("refuses names that are too short or too long", () => {
    expect(newTeamNameProblem(" x ", [])).toMatch(/at least 2/);
    expect(newTeamNameProblem("a".repeat(81), [])).toMatch(/80 characters/);
  });
  it("refuses an existing team name in any case", () => {
    expect(newTeamNameProblem("dts", ["DTS"])).toMatch(/already a team called DTS/);
  });
});
