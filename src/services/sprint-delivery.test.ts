import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  closuresFrom,
  estimateColumn,
  estimateOf,
  settingsFrom,
  sprintFrom,
} from "./sprint-delivery";
import {
  defaultSettings,
  deliveryStatuses,
  effectiveUnits,
  nextSprintPlan,
  rankBetween,
  rankForMove,
  rollingVelocity,
  statusesFor,
  type ProjectDelivery,
  type Sprint,
  type WorkItem,
} from "./sprints";

const item = (id: string, rank: number, extra: Partial<WorkItem> = {}): WorkItem => ({
  id,
  title: id,
  itemType: "story",
  workstream: "Unassigned",
  estimateUnits: null,
  statusId: "not_started",
  sprintId: null,
  backlogRank: rank,
  createdAt: "2026-12-01",
  doneAt: null,
  updatedAt: null,
  ...extra,
});
const sprint = (id: string, extra: Partial<Sprint> = {}): Sprint => ({
  id,
  name: id,
  goal: "",
  start: "2026-12-01",
  end: "2026-12-14",
  status: "planned",
  capacityUnits: 20,
  updatedAt: null,
  ...extra,
});
const delivery = (extra: Partial<ProjectDelivery> = {}): ProjectDelivery => ({
  projectId: "p",
  settings: defaultSettings(),
  settingsSaved: false,
  settingsUpdatedAt: null,
  closures: [],
  statuses: deliveryStatuses,
  items: [],
  sprints: [],
  commitments: [],
  events: [],
  estimateDefaults: {},
  justifications: [],
  ...extra,
});

describe("backlog ranks", () => {
  it("places between, before and after", () => {
    expect(rankBetween(1, 2)).toBe(1.5);
    expect(rankBetween(undefined, 2)).toBe(1);
    expect(rankBetween(4, undefined)).toBe(5);
    expect(rankBetween(undefined, undefined)).toBe(0);
  });
  const list = [item("a", 1), item("b", 2), item("c", 3)];
  it("moves an item in front of another", () => {
    expect(rankForMove(list, "c", "a")).toBe(0);
    expect(rankForMove(list, "a", "c")).toBe(2.5);
  });
  it("moves an item to the end", () => {
    expect(rankForMove(list, "a", null)).toBe(4);
  });
  it("ignores an unknown target and appends", () => {
    expect(rankForMove(list, "b", "zzz")).toBe(4);
  });
});

describe("units and velocity", () => {
  it("counts a missing estimate as 0, and 1 per item when counting tasks", () => {
    const d = delivery();
    expect(effectiveUnits(d, item("a", 0))).toBe(0);
    expect(effectiveUnits(d, item("a", 0, { estimateUnits: 3 }))).toBe(3);
    const tasks = delivery({ settings: { ...defaultSettings(), workUnit: "tasks" } });
    expect(effectiveUnits(tasks, item("a", 0, { estimateUnits: 3 }))).toBe(1);
  });
  it("averages the last three closed sprints' frozen totals", () => {
    const d = delivery({
      sprints: [
        sprint("s1", { start: "2026-09-01", status: "closed", completedUnits: 4 }),
        sprint("s2", { start: "2026-09-15", status: "closed", completedUnits: 10 }),
        sprint("s3", { start: "2026-09-29", status: "closed", completedUnits: 12 }),
        sprint("s4", { start: "2026-10-13", status: "closed", completedUnits: 9 }),
        sprint("s5", { start: "2026-10-27", status: "active" }),
      ],
    });
    expect(rollingVelocity(d)).toBe(10.3);
    expect(rollingVelocity(delivery())).toBe(0);
  });
});

describe("nextSprintPlan", () => {
  it("starts the day after the last sprint, one sprint length long, with a free name", () => {
    const d = delivery({
      sprints: [sprint("Sprint 1", { name: "Sprint 2", end: "2026-12-14", capacityUnits: 18 })],
    });
    expect(nextSprintPlan(d)).toEqual({
      name: "Sprint 3",
      start: "2026-12-15",
      end: "2026-12-28",
      capacityUnits: 18,
    });
  });
});

describe("statusesFor", () => {
  it("offers Issued only while an item has it", () => {
    expect(statusesFor([{ statusId: "done" }]).map((s) => s.id)).not.toContain("issued");
    expect(statusesFor([{ statusId: "issued" }]).map((s) => s.id)).toContain("issued");
  });
});

describe("database mapping", () => {
  it("uses defaults until settings are saved, and reads saved ones", () => {
    expect(settingsFrom(null)).toEqual(defaultSettings());
    const row = {
      approach: "hybrid",
      work_unit: "effort_hours",
      sprint_length_days: 10,
      baseline_scope: 200,
      baseline_start: "2026-11-02",
      baseline_periods: 12,
      rag_tolerance_days: 5,
      plan_velocity: 22.5,
    } as Database["public"]["Tables"]["project_delivery_settings"]["Row"];
    expect(settingsFrom(row)).toMatchObject({
      approach: "hybrid",
      workUnit: "effort_hours",
      sprintLengthDays: 10,
      baselineScope: 200,
      baselinePeriods: 12,
      ragToleranceDays: 5,
      planVelocity: 22.5,
    });
  });
  it("maps a closed sprint's frozen totals", () => {
    const row = {
      id: "s",
      name: "Sprint 1",
      goal: null,
      start_date: "2026-12-01",
      end_date: "2026-12-14",
      state: "closed",
      capacity_units: null,
      committed_units: 10,
      completed_units: 8,
      added_units: 2,
      removed_units: 1,
      closed_at: "2026-12-14T16:00:00+00:00",
      updated_at: "2026-12-14T16:00:00+00:00",
    } as Database["public"]["Tables"]["sprints"]["Row"];
    expect(sprintFrom(row)).toMatchObject({
      status: "closed",
      goal: "",
      capacityUnits: 0,
      committedUnits: 10,
      completedUnits: 8,
      addedUnits: 2,
      removedUnits: 1,
      closedAt: "2026-12-14",
    });
  });
  it("reads and writes the estimate in the work unit's column", () => {
    const row = { story_points: 3, estimated_effort_hours: 12 };
    expect(estimateOf("points", row)).toBe(3);
    expect(estimateOf("effort_hours", row)).toBe(12);
    expect(estimateOf("tasks", row)).toBeNull();
    expect(estimateColumn("points")).toBe("story_points");
    expect(estimateColumn("effort_hours")).toBe("estimated_effort_hours");
  });
  it("turns holiday dates into one closure per date, in order", () => {
    expect(
      closuresFrom([
        { date: "2026-12-26", name: "Boxing Day" },
        { date: "2026-12-25", name: "Christmas Day" },
        { date: "2026-12-25", name: "Christmas (Scotland)" },
      ]).map((c) => [c.start, c.name]),
    ).toEqual([
      ["2026-12-25", "Christmas Day"],
      ["2026-12-26", "Boxing Day"],
    ]);
  });
});
