import { describe, expect, it } from "vitest";
import { isNewPage } from "./scroll";

describe("isNewPage", () => {
  it("is false when only search params or the hash change", () => {
    expect(isNewPage("/portfolio", "/portfolio")).toBe(false);
    expect(isNewPage("/portfolio/projects/ABC", "/portfolio/projects/ABC/")).toBe(false);
  });
  it("is true for a different page", () => {
    expect(isNewPage("/portfolio", "/portfolio/programmes")).toBe(true);
    expect(isNewPage("/portfolio/projects/ABC", "/portfolio/projects/DEF")).toBe(true);
    expect(isNewPage("/", "/benefits")).toBe(true);
  });
  it("treats sibling sections of a side-menu layout as the same page", () => {
    expect(isNewPage("/settings/subscription", "/settings/data")).toBe(false);
    expect(isNewPage("/settings/data/", "/settings/account")).toBe(false);
    expect(isNewPage("/settings", "/settings/account")).toBe(true);
    expect(isNewPage("/portfolio/projects", "/portfolio/programmes")).toBe(true);
    expect(isNewPage("/settings/data", "/portfolio")).toBe(true);
  });
});
