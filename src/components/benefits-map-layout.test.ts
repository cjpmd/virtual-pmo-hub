import { describe, expect, it, vi } from "vitest";
import type { MapNode } from "@/services/benefits-map";
vi.mock("@/hooks/use-portfolio-scope", () => ({}));
vi.mock("@/hooks/use-benefits", () => ({}));
import { layout } from "./benefits-map-canvas";

const node = (id: string, type: MapNode["type"]) => ({ id, type }) as MapNode;

describe("benefits map layout", () => {
  it("stacks a column by measured heights, so tall cards never overlap", () => {
    const at = layout(
      [
        node("a", "Capability"),
        node("b", "Capability"),
        node("p", "Project"),
        node("q", "Project"),
      ],
      { a: 170, b: 90 },
    );
    expect(at["b"]!.y).toBeGreaterThanOrEqual(at["a"]!.y + 170);
    // Short cards keep the standard spacing.
    expect(at["q"]!.y - at["p"]!.y).toBe(130);
  });
});
