// @vitest-environment jsdom
// GL-35: finding an NHS organisation, joining it or being first, with the services replaced.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NhsOrganisation, NhsRequest } from "@/services/nhs-directory";
import { ServiceError } from "@/services/service-error";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  requests: vi.fn(),
  workspaces: vi.fn(),
  request: vi.fn(),
  create: vi.fn(),
  withdraw: vi.fn(),
}));
vi.mock("@/services/nhs-directory", () => ({
  listNhsDirectory: api.list,
  listMyNhsRequests: api.requests,
  listNhsWorkspaces: api.workspaces,
  requestToJoinNhs: api.request,
  createNhsOrganisation: api.create,
  isNhsListStale: (error: unknown) =>
    error instanceof ServiceError && error.code === "nhs_org_exists",
}));
vi.mock("@/services/members", () => ({
  listJoinableWorkspaces: vi.fn(),
  myPendingJoinRequestDetails: vi.fn(),
  requestToJoin: vi.fn(),
  withdrawJoinRequest: api.withdraw,
}));
vi.mock("@/services/auth", () => ({ setLastOrganisation: vi.fn(async () => undefined) }));
vi.mock("@/components/auth/auth-gate", () => ({ SignOutButton: () => <button>Sign out</button> }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
import { useMyNhsRequests } from "@/hooks/use-nhs-requests";
import { NhsSignup } from "./nhs-signup";

// jsdom has none; the checkbox measures itself with it.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const org = (key: string, name: string, extra: Partial<NhsOrganisation> = {}): NhsOrganisation => ({
  key,
  name,
  nation: "england",
  kind: "trust",
  area: null,
  alsoKnownAs: [],
  onOrmo: false,
  takesRequests: false,
  isMember: false,
  requestStatus: null,
  ...extra,
});
const leeds = org("RR8", "Leeds Teaching Hospitals NHS Trust", {
  area: "Leeds",
  onOrmo: true,
  takesRequests: true,
});
const york = org("RCB", "York and Scarborough Teaching Hospitals NHS Foundation Trust");
const hull = org("RWA", "Hull University Teaching Hospitals NHS Trust", { onOrmo: true });

const events = {
  onCreated: vi.fn(),
  onNotListed: vi.fn(),
  onBack: vi.fn(),
  onCheckAccess: vi.fn(),
};
function Page() {
  const requests = useMyNhsRequests("u1");
  if (!requests.data) return null;
  return <NhsSignup userId="u1" email="jo@nhs.net" requests={requests.data} {...events} />;
}
const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Page />
    </QueryClientProvider>,
  );
const searchBox = () => screen.findByRole("combobox");
async function choose(text: string) {
  fireEvent.change(await searchBox(), { target: { value: text } });
  fireEvent.keyDown(await searchBox(), { key: "Enter" });
}
const heading = (name: string | RegExp) => screen.findByRole("heading", { name });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

let waiting: NhsRequest[];
beforeEach(() => {
  vi.clearAllMocks();
  waiting = [];
  api.list.mockResolvedValue([leeds, york, hull]);
  api.requests.mockImplementation(async () => waiting);
  api.workspaces.mockResolvedValue([
    { id: "w1", name: "Corporate PMO", description: null },
    { id: "w2", name: "Digital and IT", description: null },
  ]);
  api.request.mockImplementation(async () => {
    waiting = [{ id: "r1", nhsKey: "RR8", workspaceId: "w2", newWorkspaceName: null }];
    return "r1";
  });
  api.withdraw.mockImplementation(async () => {
    waiting = [];
  });
  api.create.mockResolvedValue("org-1");
});
afterEach(cleanup);

describe("search", () => {
  it("moves with the arrow keys, wraps, chooses with Enter and clears with Escape", async () => {
    show();
    const box = await searchBox();
    fireEvent.change(box, { target: { value: "teaching" } });
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(3);
    expect(screen.getByText("3 matches.")).toBeTruthy();
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(box.getAttribute("aria-activedescendant")).toBe(options[0]!.id);
    expect(options[0]!.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(box, { key: "ArrowUp" });
    expect(box.getAttribute("aria-activedescendant")).toBe(options[2]!.id);
    fireEvent.keyDown(box, { key: "Escape" });
    expect(box.getAttribute("aria-activedescendant")).toBeNull();
    fireEvent.keyDown(box, { key: "Escape" });
    expect((box as HTMLInputElement).value).toBe("");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("doesn't guess when Enter is pressed with several matches", async () => {
    show();
    await choose("teaching");
    expect(await searchBox()).toBeTruthy();
  });

  it("leads out when the organisation isn't listed", async () => {
    show();
    await searchBox();
    click("My organisation isn't listed");
    expect(events.onNotListed).toHaveBeenCalled();
  });
});

describe("joining", () => {
  it("asks for a directorate or team, then shows the waiting request, which can be withdrawn", async () => {
    show();
    await choose("leeds");
    await heading("Leeds Teaching Hospitals NHS Trust is already on ORMO PMO");
    expect(screen.getByText("Join an existing directorate or team")).toBeTruthy();
    fireEvent.click(await screen.findByRole("radio", { name: "Digital and IT" }));
    click("Send request");
    await heading("Request sent to Leeds Teaching Hospitals NHS Trust");
    expect(api.request).toHaveBeenCalledWith("RR8", "", { kind: "existing", workspaceId: "w2" });
    expect(await screen.findByText("Digital and IT")).toBeTruthy();
    click("Withdraw request");
    await heading("Leeds Teaching Hospitals NHS Trust is already on ORMO PMO");
  });

  it("asks for a new directorate or team", async () => {
    show();
    await choose("leeds");
    fireEvent.click(await screen.findByRole("radio", { name: /Start a new directorate or team/ }));
    fireEvent.change(screen.getByLabelText("Directorate or team name"), {
      target: { value: "Surgery" },
    });
    click("Send request");
    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith("RR8", "", { kind: "new", name: "Surgery" }),
    );
  });

  it("opens on a waiting request when the person comes back", async () => {
    waiting = [{ id: "r1", nhsKey: "RR8", workspaceId: null, newWorkspaceName: "Surgery" }];
    show();
    await heading("Request sent to Leeds Teaching Hospitals NHS Trust");
    expect(await screen.findByText("a new team, Surgery")).toBeTruthy();
    click("Choose a different organisation");
    expect(await searchBox()).toBeTruthy();
  });

  it("sends people to a colleague when the organisation takes no requests", async () => {
    show();
    await choose("hull");
    expect(await screen.findByText(/isn't taking requests to join/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send request" })).toBeNull();
  });
});

describe("first from the organisation", () => {
  it("needs a team and the tick before it sets anything up", async () => {
    show();
    await choose("york");
    await heading("You're the first from your organisation");
    click("Set up and start 14-day trial");
    expect(screen.getByText("Choose where you're starting.")).toBeTruthy();
    expect(screen.getByText("Tick this to carry on.")).toBeTruthy();
    expect(api.create).not.toHaveBeenCalled();
    click("Digital and IT");
    fireEvent.click(screen.getByRole("checkbox"));
    click("Set up and start 14-day trial");
    await waitFor(() => expect(events.onCreated).toHaveBeenCalledWith(york.name));
    expect(api.create).toHaveBeenCalledWith("RCB", "Digital and IT");
  });

  it("offers the join screen to the second of two people at once", async () => {
    api.create.mockImplementation(async () => {
      api.list.mockResolvedValue([leeds, { ...york, onOrmo: true, takesRequests: true }, hull]);
      throw new ServiceError("invalid", "already on ORMO", { code: "nhs_org_exists" });
    });
    show();
    await choose("york");
    await heading("You're the first from your organisation");
    click("Finance");
    fireEvent.click(screen.getByRole("checkbox"));
    click("Set up and start 14-day trial");
    await heading(`${york.name} is already on ORMO PMO`);
    expect(screen.getByText(/A colleague has just set up/)).toBeTruthy();
    expect(events.onCreated).not.toHaveBeenCalled();
  });
});

it("tells someone without an NHS address what to do, and shows no one's membership", async () => {
  const hidden = { onOrmo: null, takesRequests: null, isMember: null };
  api.list.mockResolvedValue([{ ...leeds, ...hidden }]);
  show();
  fireEvent.change(await searchBox(), { target: { value: "leeds" } });
  expect(screen.queryByText("On ORMO")).toBeNull();
  expect(screen.queryByText("Be the first")).toBeNull();
  fireEvent.click(screen.getByRole("option"));
  await heading("Use your NHS email to continue");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
});
