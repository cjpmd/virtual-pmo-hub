import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, from } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, from } }));
import { getJoinSettings } from "./members";

const domains = [
  { id: "d1", kind: "entra_tenant", value: "37c354b2", created_at: "2026-12-26" },
  { id: "d2", kind: "email_domain", value: "leedsth.nhs.uk", created_at: "2026-12-26" },
];

describe("shared join domains (GL-33)", () => {
  beforeEach(() => {
    from.mockImplementation((table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: () => Promise.resolve({ data: { requests_enabled: true }, error: null }),
        order: () => Promise.resolve({ data: domains, error: null }),
      };
      expect(["organisation_join_settings", "organisation_join_domains"]).toContain(table);
      return query;
    });
  });

  it("marks only the entries the database says are shared", async () => {
    rpc.mockResolvedValue({ data: ["d1"], error: null });
    const settings = await getJoinSettings("org");
    expect(settings.domains.map((domain) => domain.shared)).toEqual([true, false]);
  });

  it("still opens the settings when the check isn't available", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "not found" } });
    const settings = await getJoinSettings("org");
    expect(settings.enabled).toBe(true);
    expect(settings.domains.every((domain) => !domain.shared)).toBe(true);
  });
});
