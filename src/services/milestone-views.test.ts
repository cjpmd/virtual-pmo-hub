import { describe, expect, it } from "vitest";
import type { MilestoneItem } from "./project-records";
import {
  comingUp,
  daysOverdue,
  defaultMilestoneView,
  isMissed,
  recent,
  slipped,
} from "./milestone-views";

const TODAY = "2026-12-09";
let n = 0;
function m(over: Partial<MilestoneItem>): MilestoneItem {
  n += 1;
  return {
    id: `m${n}`,
    projectId: "p1",
    ref: `M${n}`,
    title: `Milestone ${n}`,
    type: "delivery" as MilestoneItem["type"],
    ownerId: null,
    baselineDate: "2026-12-20",
    forecastDate: "2026-12-20",
    actualDate: null,
    status: "Future",
    slipDays: 0,
    reportToCommittee: false,
    phaseId: null,
    forumId: null,
    updatedAt: "2026-12-01T00:00:00Z",
    ...over,
  };
}

describe("milestone views", () => {
  const soon = m({ title: "Soon", forecastDate: "2026-12-15", baselineDate: "2026-12-15" });
  const later = m({ title: "Later", forecastDate: "2027-05-01", baselineDate: "2027-05-01" });
  const far = m({ title: "Far", forecastDate: "2028-01-01", baselineDate: "2028-01-01" });
  const late = m({
    title: "Late",
    baselineDate: "2026-12-01",
    forecastDate: "2027-01-10",
    slipDays: 40,
    status: "Late",
  });
  const missed = m({ title: "Missed", forecastDate: "2026-12-01", status: "Overdue" });
  const delivered = m({
    title: "Delivered",
    baselineDate: "2026-11-20",
    forecastDate: "2026-11-25",
    actualDate: "2026-11-25",
    status: "Completed",
    slipDays: 5,
  });
  const old = m({ title: "Old", actualDate: "2026-09-01", status: "Completed" });
  const all = [far, later, late, soon, missed, delivered, old];

  it("Coming up lists open milestones not yet past forecast, soonest first, within the horizon", () => {
    expect(comingUp(all, TODAY, 180).map((x) => x.title)).toEqual(["Soon", "Late", "Later"]);
    expect(comingUp(all, TODAY, null).map((x) => x.title)).toEqual([
      "Soon",
      "Late",
      "Later",
      "Far",
    ]);
    expect(comingUp(all, TODAY, null, 2)).toHaveLength(2);
  });

  it("Recent lists the last 30 days' deliveries and every missed milestone, newest first", () => {
    expect(recent(all, TODAY).map((x) => x.title)).toEqual(["Missed", "Delivered"]);
  });

  it("Slipped lists open reforecast milestones, largest first", () => {
    expect(slipped(all, TODAY, null).map((x) => x.title)).toEqual(["Late"]);
    expect(slipped(all, TODAY, 7)).toEqual([]);
  });

  it("opens on Slipped when anything has slipped, else Coming up", () => {
    expect(defaultMilestoneView(all, TODAY, 180)).toBe("slipped");
    expect(defaultMilestoneView([soon, delivered], TODAY, 180)).toBe("coming");
  });

  it("works out missed milestones and days overdue", () => {
    expect(isMissed(missed, TODAY)).toBe(true);
    expect(daysOverdue(missed, TODAY)).toBe(8);
    expect(isMissed(soon, TODAY)).toBe(false);
    expect(daysOverdue(soon, TODAY)).toBe(0);
    expect(isMissed(delivered, TODAY)).toBe(false);
  });
});
