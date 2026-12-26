// @vitest-environment jsdom
// GL-36: the operator page and the merger notice, with the services replaced.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/data/settings-data";
import type { NhsClaim } from "@/services/nhs-operator";

const api = vi.hoisted(() => ({
  access: vi.fn(),
  claims: vi.fn(),
  checks: vi.fn(),
  decide: vi.fn(),
  notice: vi.fn(),
  directory: vi.fn(),
  organisation: { organisationId: "o1", role: "admin", isDemo: false },
  pack: "nhs",
}));
vi.mock("@/services/nhs-operator", async (original) => ({
  ...(await original<object>()),
  getOperatorAccess: api.access,
  listNhsClaims: api.claims,
  listNhsRegisterChecks: api.checks,
  decideNhsClaim: api.decide,
  getNhsMergerNotice: api.notice,
}));
vi.mock("@/services/nhs-directory", () => ({ listNhsDirectory: api.directory }));
vi.mock("@/components/auth/session-provider", () => ({ useUser: () => ({ id: "u1" }) }));
vi.mock("@/components/auth/organisation-provider", () => ({
  useOrganisation: () => ({ organisation: api.organisation }),
}));
vi.mock("@/components/auth/auth-gate", () => ({ SignOutButton: () => <button>Sign out</button> }));
vi.mock("@/services/settings", async (original) => ({
  ...(await original<object>()),
  useSettings: () => ({
    ...defaultSettings,
    modules: { ...defaultSettings.modules, pack: api.pack },
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/x">{children}</a>,
}));
import { NhsMergerBanner } from "@/components/nhs-merger-banner";
import { NhsOperatorPage } from "./nhs-operator-page";

const claim = (id: string, extra: Partial<NhsClaim> = {}): NhsClaim => ({
  id,
  status: "unconfirmed",
  nhsKey: id,
  nhsName: `${id} NHS Trust`,
  closed: false,
  successors: [],
  organisationName: `${id} NHS Trust`,
  claimedByName: "Jo Shah",
  claimedByEmail: "jo@nhs.net",
  claimedAt: "2026-12-26T20:00:00Z",
  decidedAt: null,
  note: null,
  members: 1,
  workspaces: 2,
  writable: true,
  ...extra,
});
const show = (node: ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {node}
    </QueryClientProvider>,
  );
const group = (name: string) => screen.findByRole("region", { name });

beforeEach(() => {
  vi.clearAllMocks();
  api.access.mockResolvedValue("ok");
  api.checks.mockResolvedValue([]);
  api.decide.mockResolvedValue(null);
  api.pack = "nhs";
  api.organisation.role = "admin";
  api.claims.mockResolvedValue([
    claim("Leeds"),
    claim("York", { status: "confirmed", closed: true, successors: ["Hull NHS Trust"] }),
    claim("Hull", { status: "released" }),
  ]);
  api.directory.mockResolvedValue([
    {
      key: "York",
      name: "York NHS Trust",
      nation: "england",
      kind: "trust",
      area: null,
      alsoKnownAs: [],
    },
    {
      key: "Hull",
      name: "Hull NHS Trust",
      nation: "england",
      kind: "trust",
      area: "Hull",
      alsoKnownAs: [],
    },
  ]);
});
afterEach(cleanup);

describe("NhsOperatorPage (GL-36)", () => {
  it("shows nothing to anyone else, and doesn't ask for the claims", async () => {
    api.access.mockResolvedValue("none");
    show(<NhsOperatorPage />);
    await screen.findByText("This page is for ORMO's operators");
    expect(api.claims).not.toHaveBeenCalled();
  });

  it("asks an operator on a password for a stronger sign-in", async () => {
    api.access.mockResolvedValue("stronger_sign_in");
    show(<NhsOperatorPage />);
    await screen.findByText("Sign in more securely to use this page");
    expect(api.claims).not.toHaveBeenCalled();
  });

  it("sorts claims by what they need, and confirms one", async () => {
    show(<NhsOperatorPage />);
    expect(within(await group("To check")).getByText("Leeds NHS Trust")).toBeTruthy();
    const merged = within(await group("Merged: move to the new organisation"));
    expect(merged.getByText("Now part of Hull NHS Trust.")).toBeTruthy();
    expect(merged.queryByRole("button", { name: "Confirm" })).toBeNull();
    fireEvent.click(within(await group("To check")).getByRole("button", { name: "Confirm" }));
    await waitFor(() =>
      expect(api.decide).toHaveBeenCalledWith("Leeds", { kind: "confirm" }, undefined),
    );
  });

  it("links a released claim again", async () => {
    show(<NhsOperatorPage />);
    fireEvent.click(within(await group("Released")).getByRole("button", { name: "Link again" }));
    await waitFor(() =>
      expect(api.decide).toHaveBeenCalledWith("Hull", { kind: "confirm" }, undefined),
    );
  });

  it("explains a release before doing it, and keeps the dialog open if it is refused", async () => {
    api.decide.mockRejectedValue(new Error("Refused"));
    show(<NhsOperatorPage />);
    fireEvent.click(within(await group("To check")).getByRole("button", { name: "Release" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/keeps its name, data, members and trial/)).toBeTruthy();
    expect(api.decide).not.toHaveBeenCalled();
    fireEvent.change(dialog.getByLabelText(/Note/), { target: { value: "Not staff" } });
    fireEvent.click(dialog.getByRole("button", { name: "Release" }));
    await waitFor(() =>
      expect(api.decide).toHaveBeenCalledWith("Leeds", { kind: "release" }, "Not staff"),
    );
    expect(await dialog.findByRole("alert")).toBeTruthy();
  });

  it("offers the successor when moving a merged organisation", async () => {
    show(<NhsOperatorPage />);
    const merged = within(await group("Merged: move to the new organisation"));
    fireEvent.click(merged.getByRole("button", { name: "Move" }));
    const dialog = within(await screen.findByRole("dialog"));
    const move = dialog.getByRole("button", { name: "Move and confirm" });
    expect((move as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(await dialog.findByRole("radio", { name: /Hull NHS Trust/ }));
    fireEvent.click(move);
    await waitFor(() =>
      expect(api.decide).toHaveBeenCalledWith("York", { kind: "move", nhsKey: "Hull" }, ""),
    );
  });

  it("lists what the register checks found, and when one failed", async () => {
    api.checks.mockResolvedValue([
      {
        ranAt: "2027-02-01T08:00:00Z",
        since: "2026-12-31",
        changes: [
          { kind: "new", ods_code: "RNEW", our_name: null, register_name: "BRAND NEW TRUST" },
        ],
        error: null,
      },
      { ranAt: "2027-01-01T08:00:00Z", since: "2026-12-26", changes: [], error: "Answered 503" },
    ]);
    show(<NhsOperatorPage />);
    await screen.findByText("BRAND NEW TRUST (RNEW) isn't in our list.");
    expect(screen.getByText("1 change")).toBeTruthy();
    expect(screen.getByText("didn't work")).toBeTruthy();
  });
});

describe("NhsMergerBanner (GL-36)", () => {
  it("tells an admin their organisation has merged", async () => {
    api.notice.mockResolvedValue({ nhsName: "York NHS Trust", successors: ["Hull NHS Trust"] });
    show(<NhsMergerBanner />);
    await screen.findByText("York NHS Trust is now part of Hull NHS Trust.");
  });

  it("doesn't ask for members, or for organisations without the NHS pack", () => {
    api.organisation.role = "manager";
    show(<NhsMergerBanner />);
    api.organisation.role = "admin";
    api.pack = "general";
    show(<NhsMergerBanner />);
    expect(api.notice).not.toHaveBeenCalled();
  });
});
