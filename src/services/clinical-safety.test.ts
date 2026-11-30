import { describe, expect, it } from "vitest";
import { canSignOff, filterSafetyRegister, historyLines } from "@/data/clinical-safety";
import { visibleSubtabs } from "@/lib/project-tabs";
import { toDocumentSummaries, toReadiness, type ClinicalSafetyProject } from "./clinical-safety";

const project = (over: Partial<ClinicalSafetyProject>): ClinicalSafetyProject => ({
  id: "s",
  projectId: "p",
  workspaceId: "w",
  projectCode: "EPR",
  projectName: "EPR",
  applies: true,
  standard: "dcb0160",
  csoProfileId: null,
  csoName: null,
  acceptableRating: 3,
  gateEnabled: true,
  goLiveMilestoneId: null,
  goLiveLabel: null,
  goLiveForecast: null,
  goLiveActual: null,
  notes: "",
  openHazards: 0,
  overThreshold: 0,
  worstRating: null,
  documents: {},
  blockers: [],
  isSample: false,
  updatedAt: "",
  ...over,
});

describe("clinical safety service helpers", () => {
  it("reads readiness safely", () => {
    expect(toReadiness(null)).toBeNull();
    expect(toReadiness({ applies: true, gated: true, ready: false, blockers: ["x", 1] })).toEqual({
      applies: true,
      gated: true,
      ready: false,
      blockers: ["x"],
    });
  });
  it("reads the documents summary by kind", () => {
    expect(
      toDocumentSummaries({
        safety_case: { approved_version: 2, latest_version: 3, latest_status: "in_review" },
        junk: 1,
      }),
    ).toMatchObject({
      safety_case: { approvedVersion: 2, latestVersion: 3, latestStatus: "in_review" },
    });
  });
});

describe("register filters", () => {
  const rows = [
    project({ id: "a", blockers: ["no case"] }),
    project({ id: "b", overThreshold: 2, blockers: ["hazards"] }),
    project({
      id: "c",
      documents: { crmp: { approvedVersion: null, latestVersion: 1, latestStatus: "in_review" } },
    }),
    project({ id: "d", applies: false, blockers: ["x"] }),
  ];
  it("lists only projects where clinical safety applies", () => {
    expect(filterSafetyRegister(rows, "all").map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(filterSafetyRegister(rows, "not_ready").map((r) => r.id)).toEqual(["a", "b"]);
    expect(filterSafetyRegister(rows, "over_threshold").map((r) => r.id)).toEqual(["b"]);
    expect(filterSafetyRegister(rows, "awaiting").map((r) => r.id)).toEqual(["c"]);
  });
});

describe("CSO sign-off (mirrors decide_clinical_safety_document)", () => {
  it("needs the role; an assigned CSO limits it to them or a deputy", () => {
    const base = { holdsRole: true, isDeputy: false, assignedCsoId: null, currentUserId: "u" };
    expect(canSignOff(base)).toBe(true);
    expect(canSignOff({ ...base, holdsRole: false })).toBe(false);
    expect(canSignOff({ ...base, assignedCsoId: "v" })).toBe(false);
    expect(canSignOff({ ...base, assignedCsoId: "v", isDeputy: true })).toBe(true);
    expect(canSignOff({ ...base, assignedCsoId: "u" })).toBe(true);
  });
});

describe("hazard history lines", () => {
  it("shows changed fields with old and new values", () => {
    expect(
      historyLines("updated", {
        residual_rating: { from: null, to: 2 },
        status: { from: "open", to: "mitigated" },
        x: {},
      }),
    ).toEqual(["Residual rating: blank → 2", "Status: open → mitigated"]);
    expect(historyLines("control_added", { control: { description: "Tiered alerts" } })).toEqual([
      "Tiered alerts",
    ]);
    expect(historyLines("created", { title: { to: "x" } })).toEqual([]);
  });
});

describe("project sub-tabs", () => {
  it("hides Clinical safety while the module is off", () => {
    expect(visibleSubtabs("plan", () => false).map((t) => t.id)).not.toContain("safety");
    expect(visibleSubtabs("plan", () => true).map((t) => t.id)).toContain("safety");
    expect(visibleSubtabs("raid", () => false)).toHaveLength(5);
  });
});
