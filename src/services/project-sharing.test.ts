import { describe, expect, it } from "vitest";
import { accessLabel, parseSharing, parseTargets } from "./project-sharing";

describe("parseSharing", () => {
  it("reads the project_sharing answer", () => {
    const parsed = parseSharing({
      access: "member",
      can_share: true,
      home_workspace_id: "w1",
      home_workspace_name: "Delivery",
      my_share_id: null,
      shares: [
        {
          id: "s1",
          kind: "person",
          profile_id: "p1",
          workspace_id: null,
          name: "Ada",
          access: "contribute",
          paid_role: true,
          shared_by: "Pete",
          shared_at: "2026-12-10T09:00:00Z",
        },
        {
          id: "s2",
          kind: "workspace",
          workspace_id: "w2",
          name: "Corporate PMO",
          access: "view",
          paid_role: null,
        },
      ],
    });
    expect(parsed?.canShare).toBe(true);
    expect(parsed?.homeWorkspaceName).toBe("Delivery");
    expect(parsed?.shares.map((s) => [s.kind, s.access, s.paidRole])).toEqual([
      ["person", "contribute", true],
      ["workspace", "view", null],
    ]);
  });
  it("is null when the project can't be seen", () => {
    expect(parseSharing(null)).toBeNull();
    expect(parseSharing([] as never)).toBeNull();
  });
  it("defaults safely: no share rights, view", () => {
    const parsed = parseSharing({ access: "view" });
    expect(parsed).toMatchObject({ access: "view", canShare: false, myShareId: null, shares: [] });
  });
});

describe("parseTargets", () => {
  it("reads people and workspaces", () => {
    const parsed = parseTargets({
      people: [
        { profile_id: "p1", name: "Ada", job_title: null, paid_role: false, has_access: true },
      ],
      workspaces: [{ id: "w2", name: "Corporate PMO" }],
    });
    expect(parsed.people[0]).toEqual({
      profileId: "p1",
      name: "Ada",
      jobTitle: null,
      paidRole: false,
      hasAccess: true,
    });
    expect(parsed.workspaces).toEqual([{ id: "w2", name: "Corporate PMO" }]);
  });
  it("copes with nothing", () => {
    expect(parseTargets(null)).toEqual({ people: [], workspaces: [] });
  });
});

describe("accessLabel", () => {
  it("names each access", () => {
    expect(accessLabel("view")).toBe("View only");
    expect(accessLabel("contribute")).toBe("Can contribute");
  });
});
