import { describe, expect, it } from "vitest";
import { addDays, getProjectForecast } from "@/services/forecast";
import {
  closedPeriodCount,
  defaultSettings,
  deliveryStatuses,
  forecastInputFor,
  toDate,
  toIso,
  TODAY,
  type ProjectDelivery,
  type Sprint,
  type WorkItem,
} from "@/services/sprints";
import { burnUpSeries, sprintDaily } from "./report-data";

// A small project built by hand (the browser-generated store is gone, 3.2): four closed
// two-week sprints of 10, 12, 9 and 11 points, an active sprint with 12 points committed, and a
// baseline of 120 points over 10 sprints.
function fixture(): ProjectDelivery {
  const len = 14;
  const start = addDays(toDate(TODAY), -(4 * len) - 5);
  const iso = (offset: number) => toIso(addDays(start, offset));
  const items: WorkItem[] = [];
  const add = (units: number, extra: Partial<WorkItem>) => {
    items.push({
      id: `wi-${items.length + 1}`,
      title: `Item ${items.length + 1}`,
      itemType: "story",
      workstream: "Unassigned",
      estimateUnits: units,
      statusId: "not_started",
      sprintId: null,
      backlogRank: items.length,
      createdAt: iso(-3),
      doneAt: null,
      updatedAt: null,
      ...extra,
    });
  };
  const sprints: Sprint[] = [];
  [10, 12, 9, 11].forEach((done, k) => {
    const id = `s${k + 1}`;
    sprints.push({
      id,
      name: `Sprint ${k + 1}`,
      goal: "",
      start: iso(k * len),
      end: iso((k + 1) * len - 1),
      status: "closed",
      capacityUnits: 12,
      committedUnits: done,
      completedUnits: done,
      addedUnits: 0,
      removedUnits: 0,
      updatedAt: null,
    });
    add(done, { statusId: "done", sprintId: id, doneAt: iso(k * len + 3) });
  });
  sprints.push({
    id: "s5",
    name: "Sprint 5",
    goal: "",
    start: iso(4 * len),
    end: iso(5 * len - 1),
    status: "active",
    capacityUnits: 12,
    updatedAt: null,
  });
  add(5, { statusId: "done", sprintId: "s5", doneAt: iso(4 * len + 2) });
  add(7, { statusId: "in_progress", sprintId: "s5" });
  add(40, {});
  add(26, {});
  return {
    projectId: "project-1",
    settings: {
      ...defaultSettings(),
      sprintLengthDays: len,
      baselineScope: 120,
      baselineStart: iso(0),
      baselinePeriods: 10,
    },
    settingsSaved: true,
    settingsUpdatedAt: null,
    closures: [],
    statuses: deliveryStatuses,
    items,
    sprints,
    commitments: [
      { sprintId: "s5", workItemId: "wi-5", unitsAtStart: 5, addedAfterStart: false },
      { sprintId: "s5", workItemId: "wi-6", unitsAtStart: 7, addedAfterStart: false },
    ],
    events: [],
    estimateDefaults: {},
    justifications: [],
  };
}

describe("burnUpSeries", () => {
  const d = fixture();
  const f = getProjectForecast(forecastInputFor(d));
  const rows = burnUpSeries(d, f);
  const n = closedPeriodCount(d);

  it("has one row per period from 0, in order", () => {
    expect(rows.length).toBeGreaterThan(n);
    rows.forEach((row, index) => expect(row.period).toBe(index));
  });
  it("starts at the baseline scope with nothing done", () => {
    expect(rows[0]?.scope).toBe(d.settings.baselineScope);
    expect(rows[0]?.done).toBe(0);
  });
  it("never plans more than the baseline scope", () => {
    for (const row of rows) expect(row.planned).toBeLessThanOrEqual(d.settings.baselineScope);
    expect(rows.at(-1)?.planned).toBe(
      Math.round(
        Math.min(
          d.settings.baselineScope,
          ((rows.length - 1) * d.settings.baselineScope) / d.settings.baselinePeriods,
        ),
      ),
    );
  });
  it("forecasts from the last closed period, inside its range and the forecast scope", () => {
    for (const row of rows.slice(n)) {
      expect(row.forecast).toBeLessThanOrEqual(row.forecastScope!);
      expect(row.cone?.length).toBe(2);
    }
    for (const row of rows.slice(0, n)) expect(row.forecast).toBeUndefined();
  });
});

describe("sprintDaily", () => {
  const d = fixture();
  const sprint = d.sprints.find((s) => s.status === "active") ?? d.sprints[0];

  it("gives an ideal line from the commitment down to zero", () => {
    if (!sprint) return;
    const result = sprintDaily(d, sprint);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0]?.ideal).toBe(Math.round(result.committed * 10) / 10);
    if (result.rows.length > 1) expect(result.rows.at(-1)?.ideal).toBe(0);
    for (const row of result.rows) expect(row.ideal).toBeLessThanOrEqual(result.committed);
  });
});
