import { describe, expect, it } from "vitest";
import { toLogoBackground } from "./org-settings";

describe("toLogoBackground", () => {
  it("keeps a stored choice and falls back to a white tile", () => {
    expect(toLogoBackground("none")).toBe("none");
    expect(toLogoBackground("brand")).toBe("brand");
    expect(toLogoBackground("white")).toBe("white");
    expect(toLogoBackground(undefined)).toBe("white");
    expect(toLogoBackground("purple")).toBe("white");
  });
});
