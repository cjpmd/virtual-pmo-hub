import { describe, expect, it } from "vitest";
import {
  homepageNeedsSplash,
  homepagePresentationScript,
  homepageSessionKey,
} from "./homepage-presentation";

describe("homepage saved-session presentation", () => {
  it("shows public content immediately when no saved sign-in exists", () => {
    expect(homepageNeedsSplash(() => null, false)).toBe(false);
  });
  it("keeps the splash for a saved sign-in until Supabase resolves it", () => {
    expect(homepageNeedsSplash(() => "saved-session", false)).toBe(true);
  });
  it("keeps the splash for stale or invalid saved entries until resolution", () => {
    expect(homepageNeedsSplash(() => "invalid", false)).toBe(true);
    expect(homepageNeedsSplash(() => "", false)).toBe(true);
  });
  it("keeps the splash when storage is blocked", () => {
    expect(
      homepageNeedsSplash(() => {
        throw new Error("Blocked");
      }, false),
    ).toBe(true);
  });
  it("keeps the splash when an editor frame may restore a brokered session", () => {
    expect(homepageNeedsSplash(() => null, true)).toBe(true);
  });
  it("derives the saved-session key from the configured project", () => {
    expect(homepageSessionKey("https://configured-project.supabase.co")).toBe(
      "sb-configured-project-auth-token",
    );
  });
  it.each([null, "saved-session"])("the standalone head script handles %s", (saved) => {
    const attributes: Record<string, string> = {};
    const window = {
      localStorage: {
        getItem: (key: string) => {
          expect(key).toBe("configured-key");
          return saved;
        },
      },
      parent: null as unknown,
    };
    window.parent = window;
    const document = {
      documentElement: {
        setAttribute: (key: string, value: string) => {
          attributes[key] = value;
        },
      },
    };
    new Function("window", "document", homepagePresentationScript("configured-key"))(
      window,
      document,
    );
    expect(attributes["data-home-session"]).toBe(saved === null ? "none" : "check");
  });
});
