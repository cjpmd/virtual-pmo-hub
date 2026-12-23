import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ active: [] as { id: string }[], rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const query = {
    select: () => query,
    eq: () => query,
    is: () => query,
    limit: () => Promise.resolve({ data: db.active, error: null }),
  };
  return { supabase: { from: () => query, rpc: db.rpc } };
});
import { emptySampleIds, isSample, type SampleIds } from "./sample-data";

const ids: SampleIds = {
  ...emptySampleIds,
  project: new Set(["p1"]),
  projectCode: new Set(["CRM"]),
  risk: new Set(["r1"]),
  active: true,
};

describe("isSample", () => {
  it("matches only ids of the given kind", () => {
    expect(isSample(ids, "project", "p1")).toBe(true);
    expect(isSample(ids, "risk", "p1")).toBe(false);
    expect(isSample(ids, "projectCode", "CRM")).toBe(true);
    expect(isSample(ids, "project", "p2")).toBe(false);
  });
  it("reads as not sample before the ids load, or with no id", () => {
    expect(isSample(undefined, "project", "p1")).toBe(false);
    expect(isSample(ids, "project", null)).toBe(false);
    expect(isSample(ids, "project", "")).toBe(false);
  });
});

describe("NHS sample trust (NHS-8)", () => {
  it("is not active until loaded", () => {
    expect(emptySampleIds.nhsActive).toBe(false);
  });
  it("is recognised by its first programme's name", async () => {
    const { NHS_SAMPLE_PROGRAMME } = await import("./sample-data");
    expect(NHS_SAMPLE_PROGRAMME).toBe("Elective recovery");
  });

  describe("adding it", () => {
    beforeEach(() => {
      db.rpc.mockReset().mockResolvedValue({ data: {}, error: null });
    });
    const calls = () => db.rpc.mock.calls.map(([name]) => name);
    it("adds the sample portfolio in its own request first on a new organisation", async () => {
      const { seedNhsSampleData } = await import("./sample-data");
      db.active = [];
      await seedNhsSampleData("org-1");
      expect(calls()).toEqual(["seed_sample_data", "seed_nhs_sample_data"]);
    });
    it("goes straight to the NHS trust when the sample portfolio is there", async () => {
      const { seedNhsSampleData } = await import("./sample-data");
      db.active = [{ id: "p1" }];
      await seedNhsSampleData("org-1");
      expect(calls()).toEqual(["seed_nhs_sample_data"]);
    });
  });
});
