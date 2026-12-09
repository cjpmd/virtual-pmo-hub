// @vitest-environment jsdom
// The demo banner shows only to demo guests (viewers), not to the team that maintains the demo.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const state = vi.hoisted(() => ({ isDemo: true, role: "viewer", anonymous: false }));
vi.mock("@/components/auth/session-provider", () => ({
  useSession: () => ({ user: { is_anonymous: state.anonymous } }),
}));
vi.mock("@/services/auth", () => ({
  isGuestUser: (user: { is_anonymous?: boolean } | null) => Boolean(user?.is_anonymous),
}));
vi.mock("@/components/auth/organisation-provider", () => ({
  useOrganisation: () => ({ organisation: { isDemo: state.isDemo, role: state.role } }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
import { DemoBanner, isDemoGuest } from "./demo-banner";

const show = (isDemo: boolean, role: string, anonymous = false) => {
  state.isDemo = isDemo;
  state.role = role;
  state.anonymous = anonymous;
  return render(<DemoBanner />);
};

afterEach(cleanup);

describe("DemoBanner", () => {
  it("offers a demo guest their own free trial", () => {
    show(true, "viewer");
    expect(screen.getByText("You're viewing the demo")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start your free trial" }).getAttribute("href")).toBe(
      "/signup/setup",
    );
  });

  it("sends an anonymous guest to create an account first", () => {
    show(true, "viewer", true);
    expect(screen.getByRole("link", { name: "Start your free trial" }).getAttribute("href")).toBe(
      "/signup",
    );
  });

  it("stays hidden for the demo's own team and for real organisations", () => {
    for (const [isDemo, role] of [
      [true, "admin"],
      [true, "pmo"],
      [true, "contributor"],
      [false, "viewer"],
    ] as const) {
      const { container } = show(isDemo, role);
      expect(container.innerHTML).toBe("");
      cleanup();
    }
    expect(isDemoGuest({ isDemo: true, role: "viewer" })).toBe(true);
  });
});
