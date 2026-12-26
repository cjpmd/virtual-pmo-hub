// GL-35: NHS people find their organisation on /signup/setup. Every response that decides the
// screens is replaced (no organisation yet, the NHS list, the requests), and so is every write, so
// nothing is created or sent and it never needs a real NHS address.
import type { Page, Route } from "@playwright/test";
import { expect, expectNoErrorBoundary, test } from "./fixtures";

const entry = (key: string, name: string, extra: Record<string, unknown> = {}) => ({
  key,
  name,
  nation: "england",
  kind: "trust",
  area: null,
  also_known_as: [],
  on_ormo: false,
  takes_requests: false,
  confirmed: false,
  is_member: false,
  request_status: null,
  ...extra,
});
const LEEDS = "Leeds Teaching Hospitals NHS Trust";
const CAMBRIDGE = "Cambridge University Hospitals NHS Foundation Trust";
const SANDWELL = "Sandwell and West Birmingham Hospitals NHS Trust";

/** A small stand-in for the database: writes change what the next read returns. */
async function pretendNhs(page: Page, options: { personalEmail?: boolean; race?: boolean } = {}) {
  const state = { onOrmo: false, request: null as Record<string, unknown> | null };
  const sent: Record<string, unknown[]> = { request_to_join_nhs: [], create_nhs_organisation: [] };
  const rest = (path: string, handler: (route: Route) => unknown) =>
    page.route(
      (url) => url.pathname.endsWith(`/rest/v1/${path}`),
      (route) =>
        route.request().method() === "OPTIONS" ? route.fallback() : (handler(route) as undefined),
    );
  await rest("organisation_members", (route) => route.fulfill({ json: [] }));
  await rest("rpc/find_joinable_organisations", (route) => route.fulfill({ json: [] }));
  await rest("profiles", (route) =>
    route.request().method() === "PATCH" ? route.fulfill({ json: [] }) : route.fallback(),
  );
  await rest("organisation_join_requests", (route) =>
    route.fulfill({ json: state.request ? [state.request] : [] }),
  );
  await rest("rpc/nhs_directory_list", (route) => {
    const rows = [
      entry("RR8", LEEDS, { area: "Leeds", on_ormo: true, takes_requests: true }),
      entry("RGT", CAMBRIDGE, {
        kind: "foundation_trust",
        area: "Cambridge",
        also_known_as: ["Addenbrooke's Hospital"],
        on_ormo: state.onOrmo,
        takes_requests: state.onOrmo,
      }),
      entry("RXK", SANDWELL, { area: "West Bromwich" }),
      ...Array.from({ length: 12 }, (_, i) =>
        entry(`SCT-${i}`, `NHS Board ${i}`, { nation: "scotland", kind: "health_board" }),
      ),
    ];
    const hidden = { on_ormo: null, takes_requests: null, confirmed: null, is_member: null };
    return route.fulfill({
      json: options.personalEmail ? rows.map((row) => ({ ...row, ...hidden })) : rows,
    });
  });
  await rest("rpc/nhs_joinable_workspaces", (route) =>
    route.fulfill({
      json: [
        { workspace_id: "w1", name: "Corporate PMO", description: "" },
        { workspace_id: "w2", name: "Digital and IT", description: "" },
      ],
    }),
  );
  await rest("rpc/request_to_join_nhs", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    sent["request_to_join_nhs"]!.push(body);
    state.request = {
      id: "00000000-0000-4000-8000-000000000001",
      nhs_key: body["p_key"],
      workspace_id: body["p_workspace_id"] ?? null,
      new_workspace_name: body["p_new_workspace_name"] ?? null,
    };
    return route.fulfill({ json: "00000000-0000-4000-8000-000000000001" });
  });
  await rest("rpc/create_nhs_organisation", (route) => {
    sent["create_nhs_organisation"]!.push(route.request().postDataJSON());
    if (!options.race) return route.fulfill({ json: "00000000-0000-4000-8000-000000000002" });
    state.onOrmo = true;
    return route.fulfill({
      status: 400,
      json: {
        code: "P0001",
        message: "Already on ORMO PMO.",
        hint: "nhs_org_exists",
        details: null,
      },
    });
  });
  await page.route("**/functions/v1/**", (route) =>
    route.request().method() === "OPTIONS" ? route.fallback() : route.fulfill({ json: {} }),
  );
  return sent;
}

async function openSearch(page: Page) {
  await page.goto("/signup/setup");
  await page.getByRole("radio", { name: /^NHS/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  const box = page.getByRole("combobox", { name: "Search NHS organisations" });
  await expect(box).toBeFocused();
  return box;
}

/** No page scrolls sideways, at either project's width. */
const expectFits = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

test("asks to join a directorate, and shows the request", async ({ page }) => {
  const sent = await pretendNhs(page);
  const box = await openSearch(page);
  await box.fill("leeds");
  await box.press("ArrowDown");
  await expect(page.getByRole("option", { name: LEEDS })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("option")).toContainText("On ORMO");
  await expectFits(page);
  await box.press("Enter");
  await page.getByRole("radio", { name: "Digital and IT" }).click();
  await expectFits(page);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("heading", { name: `Request sent to ${LEEDS}` })).toBeVisible();
  expect(sent["request_to_join_nhs"]).toEqual([{ p_key: "RR8", p_workspace_id: "w2" }]);
  // Coming back later opens the waiting request, not the first question.
  await page.reload();
  await expect(page.getByRole("heading", { name: `Request sent to ${LEEDS}` })).toBeVisible();
  await expectNoErrorBoundary(page);
});

test("asks to start a new directorate", async ({ page }) => {
  const sent = await pretendNhs(page);
  const box = await openSearch(page);
  await box.fill("leeds");
  await page.getByRole("option", { name: LEEDS }).click();
  await page.getByRole("radio", { name: /Start a new directorate or team/ }).click();
  await page.getByLabel("Directorate or team name").fill("Surgery");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("a new team, Surgery")).toBeVisible();
  expect(sent["request_to_join_nhs"]).toEqual([{ p_key: "RR8", p_new_workspace_name: "Surgery" }]);
});

test("sets up an organisation as its first person", async ({ page }) => {
  const sent = await pretendNhs(page);
  const box = await openSearch(page);
  await box.fill("addenbrookes");
  await expect(page.getByRole("option")).toContainText("also Addenbrooke's Hospital");
  await expect(page.getByRole("option")).toContainText("Be the first");
  await page.getByRole("option").click();
  await page.getByRole("button", { name: "Digital and IT" }).click();
  await page.getByRole("checkbox").click();
  await expectFits(page);
  await page.getByRole("button", { name: "Set up and start 14-day trial" }).click();
  await expect(page.getByRole("heading", { name: `${CAMBRIDGE} is ready` })).toBeVisible();
  await expect(page.getByText(/We check the first person/)).toBeVisible();
  expect(sent["create_nhs_organisation"]).toHaveLength(1);
  expect(sent["create_nhs_organisation"]![0]).toMatchObject({
    p_key: "RGT",
    p_first_workspace: "Digital and IT",
  });
});

test("an organisation that isn't listed goes to the ordinary set-up", async ({ page }) => {
  await pretendNhs(page);
  const box = await openSearch(page);
  await box.fill("zzz");
  await expect(page.getByText(/^No match\./)).toBeVisible();
  await page.getByRole("button", { name: "My organisation isn't listed" }).click();
  await expect(page.getByRole("heading", { name: "Name your organisation" })).toBeVisible();
  await page.getByLabel("Organisation name").fill("Elm Tree Surgery");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Financial year starts")).toHaveValue("4");
  // Back from the name returns to the search.
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("combobox", { name: "Search NHS organisations" })).toBeVisible();
});

test("someone without an NHS address sees no one's membership", async ({ page }) => {
  await pretendNhs(page, { personalEmail: true });
  const box = await openSearch(page);
  await box.fill("leeds");
  await expect(page.getByRole("option")).not.toContainText(/On ORMO|Be the first/);
  await page.getByRole("option").click();
  await expect(page.getByRole("heading", { name: "Use your NHS email to continue" })).toBeVisible();
});

test("two people at once: the second is offered the join screen", async ({ page, problems }) => {
  await pretendNhs(page, { race: true });
  const box = await openSearch(page);
  await box.fill("addenbrookes");
  await page.getByRole("option").click();
  await page.getByRole("button", { name: "Finance", exact: true }).click();
  await page.getByRole("checkbox").click();
  await page.getByRole("button", { name: "Set up and start 14-day trial" }).click();
  await expect(page.getByText(/A colleague has just set up/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send request" })).toBeVisible();
  // The refusal is the point of this test, so its own error response isn't a problem.
  expect(problems.every((problem) => /create_nhs_organisation|status of 400/.test(problem))).toBe(
    true,
  );
  problems.length = 0;
});

test("other sectors carry on as before", async ({ page }) => {
  await pretendNhs(page);
  await page.goto("/signup/setup");
  await page.getByRole("radio", { name: /^General/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Name your organisation" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "Your sector" })).toBeVisible();
});
