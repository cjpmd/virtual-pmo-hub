import { describe, expect, it } from "vitest";
import {
  PLANNER_IMPORT_MODES,
  importOnceSummary,
  linkStatusText,
  plannerRedirectUri,
  syncSummary,
  unlinkedPlans,
} from "./planner-import";

describe("planner import helpers", () => {
  it("leaves out plans already linked in the organisation", () => {
    const plans = [
      { id: "a", title: "A", groupId: null },
      { id: "b", title: "B", groupId: "g" },
    ];
    expect(unlinkedPlans(plans, [{ planId: "a" }]).map((p) => p.id)).toEqual(["b"]);
    expect(unlinkedPlans(plans, [])).toHaveLength(2);
  });
  it("summarises a sync", () => {
    expect(
      syncSummary({ created: 3, updated: 0, removed: 0, tasks: 3, unmatched_assignees: 0 }),
    ).toBe("Synced from Planner: 3 tasks, 3 new.");
    expect(
      syncSummary({ created: 0, updated: 1, removed: 1, tasks: 1, unmatched_assignees: 1 }),
    ).toBe(
      "Synced from Planner: 1 task, 1 updated, 1 removed. 1 assignment couldn't be matched to a person.",
    );
    expect(
      syncSummary({
        created: 2,
        updated: 0,
        removed: 0,
        tasks: 2,
        unmatched_assignees: 0,
        people_added: 3,
      }),
    ).toBe(
      "Synced from Planner: 2 tasks, 2 new. Added 3 people from Planner to People (no ORMO login).",
    );
    expect(syncSummary(undefined)).toBe("Synced");
  });
  it("describes a link's status", () => {
    expect(linkStatusText({ status: "active", lastError: null })).toBe(
      "Synced from Microsoft Planner",
    );
    expect(linkStatusText({ status: "failing", lastError: "Plan deleted" })).toBe("Plan deleted");
    expect(linkStatusText({ status: "needs_connection", lastError: null })).toBe(
      "Nobody is connected to sync this plan.",
    );
  });
  it("builds the callback address", () => {
    expect(plannerRedirectUri("https://pmo.originoverthrow.com")).toBe(
      "https://pmo.originoverthrow.com/connect-microsoft/callback",
    );
  });
});

describe("import modes", () => {
  it("offers read-only sync and import once; two-way is listed but not yet available", () => {
    expect(PLANNER_IMPORT_MODES.filter((m) => m.available).map((m) => m.value)).toEqual([
      "sync",
      "once",
    ]);
    expect(PLANNER_IMPORT_MODES.filter((m) => !m.available)).toHaveLength(2);
  });
  it("says imported tasks are now managed in ORMO", () => {
    expect(
      importOnceSummary({ tasks: 1, created: 1, updated: 0, removed: 0, people_added: 2 } as never),
    ).toBe(
      "Imported 1 task from Planner. They're now managed in ORMO; Planner won't be updated. Added 2 people from Planner to People (no ORMO login).",
    );
    expect(importOnceSummary(undefined)).toContain("Imported 0 tasks");
  });
});
