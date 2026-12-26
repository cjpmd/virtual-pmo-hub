import { describe, expect, it } from "vitest";
import { readTargets, spreadTargets } from "./measure-targets";

describe("measure targets", () => {
  it("spreads evenly from the baseline to the final target, up or down", () => {
    expect(spreadTargets(0, 100, 4)).toEqual([25, 50, 75, 100]);
    expect(spreadTargets(72, 40, 4)).toEqual([64, 56, 48, 40]);
    expect(spreadTargets(0, 10, 3)).toEqual([3.33, 6.67, 10]);
  });

  it("keeps what was typed and fills the blanks", () => {
    expect(readTargets(0, ["", "10", "", "100"])).toEqual({ ok: true, values: [25, 10, 75, 100] });
    expect(readTargets(10, ["0", "", "", "50"])).toEqual({ ok: true, values: [0, 30, 40, 50] });
  });

  it("needs a final target that differs from the baseline", () => {
    expect(readTargets(5, ["", "", " "]).ok).toBe(false);
    expect(readTargets(5, ["", "", "5"]).ok).toBe(false);
    expect(readTargets(5, ["abc", "", "9"]).ok).toBe(false);
    expect(readTargets(5, []).ok).toBe(false);
  });
});
