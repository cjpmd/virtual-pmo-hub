import { describe, expect, it } from "vitest";
import { archivedItems } from "./entities";
import { sayAlreadyLinked } from "./record-links";
import { ServiceError } from "./service-error";
import { inSentence } from "./settings";

const row = (id: string, day: string, extra = {}) => ({
  id,
  name: `Name ${id}`,
  workspace_id: "w",
  archived_at: `2026-12-${day}T09:00:00Z`,
  updated_at: `2026-12-${day}T09:00:00Z`,
  ...extra,
});

describe("archived items", () => {
  it("lists newest first and names the archived parent that comes back first", () => {
    const items = archivedItems(
      [row("pf", "01")],
      [row("pg", "02", { portfolio_id: "pf" }), row("pg2", "05", { portfolio_id: "live" })],
      [
        row("a", "03", { code: "A", programme_id: "pg" }),
        row("b", "04", { code: "B", programme_id: "live", portfolio_id: null }),
        row("c", "06", { code: "C", programme_id: null, portfolio_id: "pf" }),
      ],
    );
    expect(items.map((item) => [item.id, item.blockedBy])).toEqual([
      ["c", "Name pf"],
      ["pg2", null],
      ["b", null],
      ["a", "Name pg"],
      ["pg", "Name pf"],
      ["pf", null],
    ]);
  });
});

describe("wording", () => {
  it("keeps acronyms inside a sentence", () => {
    expect(inSentence("CIP scheme")).toBe("CIP scheme");
    expect(inSentence("BAF risk")).toBe("BAF risk");
    expect(inSentence("Savings scheme")).toBe("savings scheme");
    expect(inSentence("QIA / EqIA")).toBe("QIA / EqIA");
  });

  it("explains a link that is already there, and passes other errors on", async () => {
    await expect(
      sayAlreadyLinked(Promise.reject(new ServiceError("conflict", "In use"))),
    ).rejects.toThrow("already linked");
    await expect(
      sayAlreadyLinked(Promise.reject(new ServiceError("forbidden", "No"))),
    ).rejects.toThrow("No");
  });
});
