import { describe, expect, it } from "vitest";
import { milestoneState } from "./milestone-status";
import { slipRows } from "./project-schedule";
import { daysOverdue, isMissed } from "./milestone-views";
import type { MilestoneItem } from "./project-records";

const TODAY = "2026-12-15";

describe("milestone state", () => {
  it("calls an unchanged forecast that has passed overdue, not on time", () => {
    // MEMO: Data Migration due 11 Dec, Cutover due 14 Dec, nothing reforecast or delivered.
    const migration = {
      baselineDate: "2026-12-11",
      forecastDate: "2026-12-11",
      actualDate: null,
      slipDays: 0,
    };
    const cutover = {
      baselineDate: "2026-12-14",
      forecastDate: "2026-12-14",
      actualDate: null,
      slipDays: 0,
    };
    expect(milestoneState(migration, TODAY)).toEqual({
      kind: "overdue",
      overdueDays: 4,
      slipDays: 0,
      label: "Overdue 4d",
    });
    expect(milestoneState(cutover, TODAY).label).toBe("Overdue 1d");
  });

  it("is not overdue on its due date", () => {
    const due = { forecastDate: TODAY, actualDate: null, slipDays: 0 };
    expect(milestoneState(due, TODAY)).toMatchObject({ kind: "on_time", label: "On time" });
  });

  it("labels slip for open and delivered milestones", () => {
    expect(
      milestoneState({ forecastDate: "2027-01-08", actualDate: null, slipDays: 9 }, TODAY),
    ).toMatchObject({ kind: "slipped", label: "+9d" });
    expect(
      milestoneState(
        { baselineDate: "2026-11-01", forecastDate: "2026-11-05", actualDate: "2026-11-05" },
        TODAY,
      ),
    ).toMatchObject({ kind: "delivered", slipDays: 4, label: "+4d" });
  });

  it("follows a stored Overdue status and ignores Completed", () => {
    expect(
      milestoneState({ forecastDate: "2027-01-01", actualDate: null, status: "Overdue" }, TODAY)
        .kind,
    ).toBe("overdue");
    expect(
      milestoneState({ forecastDate: "2026-12-01", actualDate: null, status: "Completed" }, TODAY)
        .kind,
    ).toBe("on_time");
  });

  it("gives the project and portfolio cards the same answer", () => {
    const portfolioItem = {
      id: "m1",
      title: "Cutover",
      type: "delivery",
      baselineDate: "2026-12-14",
      forecastDate: "2026-12-14",
      actualDate: null,
      status: "Overdue",
      slipDays: 0,
    } as unknown as MilestoneItem;
    const [row] = slipRows(
      [{ ...portfolioItem, phaseName: null, slipBand: "on_time" }],
      TODAY,
      "date",
    );
    expect(row?.overdue).toBe(true);
    expect(row?.valueLabel).toBe("Overdue 1d");
    expect(isMissed(portfolioItem, TODAY)).toBe(true);
    expect(daysOverdue(portfolioItem, TODAY)).toBe(row?.overdueDays);
  });
});
