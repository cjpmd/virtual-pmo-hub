// Open demo: "View demo" falls back to signing in while anonymous sign-ins are switched off.
import { describe, expect, it, vi } from "vitest";
vi.mock("@/services/auth", () => ({ joinDemoAsViewer: vi.fn(), signInAsGuest: vi.fn() }));
import { ServiceError } from "@/services/service-error";
import { guestSignInsOff } from "./demo-entry";

describe("guestSignInsOff", () => {
  it("recognises Supabase's refusal by code or message", () => {
    const byCode = new ServiceError("invalid", "x", { code: "anonymous_provider_disabled" });
    const byMessage = new ServiceError("invalid", "x", {
      cause: { message: "Anonymous sign-ins are disabled" },
    });
    expect(guestSignInsOff(byCode)).toBe(true);
    expect(guestSignInsOff(byMessage)).toBe(true);
    expect(guestSignInsOff(new ServiceError("network", "offline"))).toBe(false);
  });
});
