import { describe, expect, it } from "vitest";
import { readTargets, spreadTargets, targetWindow } from "./measure-targets";

describe("measure targets", () => {
  it("spreads evenly from the baseline to the final target, up or down", () => {
    expect(spreadTargets(0, 100, 4)).toEqual([25, 50, 75, 100]);
    expect(spreadTargets(72, 40, 4)).toEqual([64, 56, 48, 40]);
    expect(spreadTargets(0, 10, 3)).toEqual([3.33, 6.67, 10]);
  });

  it("keeps what was typed and steps evenly between", () => {
    const values = (baseline: number, typed: string[]) => {
      const read = readTargets(baseline, typed);
      return read.ok ? read.values : read.message;
    };
    expect(values(0, ["", "", "", "100"])).toEqual([25, 50, 75, 100]);
    expect(values(0, ["", "10", "", "100"])).toEqual([5, 10, 55, 100]);
    expect(values(10, ["0", "", "", "60"])).toEqual([0, 20, 40, 60]);
  });

  it("takes the last target filled in as the final one and leaves later periods blank", () => {
    expect(readTargets(0, ["", "50", "", ""])).toEqual({
      ok: true,
      values: [25, 50, null, null],
      final: 1,
    });
    expect(readTargets(20, ["", "", "", "12", "", "", "", "4"])).toEqual({
      ok: true,
      values: [18, 16, 14, 12, 10, 8, 6, 4],
      final: 7,
    });
  });

  it("needs a target that differs from the baseline", () => {
    expect(readTargets(5, ["", "", " "]).ok).toBe(false);
    expect(readTargets(5, ["", "", "5"]).ok).toBe(false);
    expect(readTargets(5, ["abc", "", "9"]).ok).toBe(false);
    expect(readTargets(5, []).ok).toBe(false);
  });

  it("opens the form on whole years: this year, or the years with targets", () => {
    expect(targetWindow(4, 1, [])).toEqual({ start: 0, end: 4 });
    expect(targetWindow(12, 1, [])).toEqual({ start: 0, end: 4 });
    expect(targetWindow(16, 5, [])).toEqual({ start: 4, end: 8 });
    expect(targetWindow(12, 5, [0, 1, 2, 3])).toEqual({ start: 0, end: 4 });
    expect(targetWindow(12, 1, [0, 6])).toEqual({ start: 0, end: 8 });
    expect(targetWindow(0, -1, [])).toEqual({ start: 0, end: 0 });
  });
});
