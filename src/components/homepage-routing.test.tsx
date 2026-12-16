import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ status: "loading" }));
const navigate = vi.hoisted(() => vi.fn((_props: { to: string; replace: boolean }) => null));
const publicHome = vi.hoisted(() => vi.fn(() => null));
vi.mock("@tanstack/react-router", () => ({
  Navigate: navigate,
}));
vi.mock("@/components/auth/session-provider", () => ({ useSession: () => state }));
vi.mock("@/components/public-home", () => ({ PublicHome: publicHome }));
import { HomepageLanding as Landing } from "./homepage-landing";

describe("homepage session routing", () => {
  beforeEach(() => vi.clearAllMocks());
  it("includes public content before the session resolves so the pre-paint hint can show or hide it", () => {
    state.status = "loading";
    renderToStaticMarkup(<Landing />);
    expect(publicHome).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
  it("shows public content once signed out", () => {
    state.status = "signed_out";
    renderToStaticMarkup(<Landing />);
    expect(publicHome).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
  it("redirects a confirmed signed-in visitor without rendering the public homepage", () => {
    state.status = "signed_in";
    renderToStaticMarkup(<Landing />);
    expect(publicHome).not.toHaveBeenCalled();
    expect(navigate.mock.calls[0]?.[0]).toMatchObject({ to: "/portfolio", replace: true });
  });
});
