import { describe, expect, it } from "vitest";
import { planIdFromLink } from "./planner-link";

const ID = "xqQg5FS2LkCp935s-FIFm2QAFkHM";

describe("planIdFromLink", () => {
  it("reads the new Planner's links", () => {
    expect(
      planIdFromLink(`https://planner.cloud.microsoft/webui/plan/${ID}/view/board?tid=ae32`),
    ).toBe(ID);
    expect(planIdFromLink(`https://planner.cloud.microsoft/webui/v1/plan/${ID}?tid=1`)).toBe(ID);
  });

  it("reads the old web app's links", () => {
    expect(
      planIdFromLink(`https://tasks.office.com/contoso.com/Home/PlanViews/${ID}?Type=PlanLink`),
    ).toBe(ID);
    expect(
      planIdFromLink(
        `https://tasks.office.com/contoso.com/en-GB/Home/Planner/#/plantaskboard?groupId=g1&planId=${ID}`,
      ),
    ).toBe(ID);
  });

  it("reads a Planner address wrapped inside a Teams link", () => {
    const inner = encodeURIComponent(`https://tasks.office.com/x/Home/PlanViews/${ID}`);
    const context = encodeURIComponent(JSON.stringify({ subEntityId: inner }));
    expect(
      planIdFromLink(
        `https://teams.microsoft.com/l/entity/com.microsoft.teamspace.tab.planner/t?context=${context}`,
      ),
    ).toBe(ID);
  });

  it("takes a bare plan id, with spaces around it", () => {
    expect(planIdFromLink(`  ${ID} `)).toBe(ID);
  });

  it("refuses anything without a plan id", () => {
    expect(planIdFromLink("")).toBeNull();
    expect(planIdFromLink("https://planner.cloud.microsoft/webui/myplans")).toBeNull();
    expect(planIdFromLink("not a link")).toBeNull();
    expect(planIdFromLink("https://example.com/plan/ab")).toBeNull();
  });
});
