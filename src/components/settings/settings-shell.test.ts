// The demo is public: demo guests see only the configuration sections of Settings.
import { describe, expect, it, vi } from "vitest";
vi.mock("@/components/auth/organisation-provider", () => ({ useOrganisation: vi.fn() }));
vi.mock("@/components/demo-banner", () => ({ isDemoGuest: vi.fn() }));
import { DEMO_GUEST_SECTIONS, settingsSections, settingsSectionsFor } from "./settings-shell";

describe("settingsSectionsFor", () => {
  it("gives everyone else every section", () => {
    expect(settingsSectionsFor(false)).toEqual(settingsSections);
  });

  it("hides every section that lists people, accounts or billing from demo guests", () => {
    const ids = settingsSectionsFor(true).map((section) => section.id);
    for (const hidden of [
      "account",
      "workspaces",
      "modules",
      "members",
      "users",
      "notifications",
      "integrations",
      "data",
      "subscription",
    ]) {
      expect(ids).not.toContain(hidden);
    }
    expect(ids).toContain("organisation");
    expect(ids).toHaveLength(DEMO_GUEST_SECTIONS.size);
  });
});
