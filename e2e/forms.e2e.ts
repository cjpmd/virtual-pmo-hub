// The registers' New forms: what is typed is what is saved, a value the database can't hold is
// refused with a message, and the keyboard works. The risk is never saved; the request is removed
// again. Runs as the main test user (organisation PMO).
import type { Page } from "@playwright/test";
import { expect, expectNoErrorBoundary, settle, test } from "./fixtures";
import { rest } from "./rest";

async function openProjectRaid(page: Page) {
  const [project] = await rest<{ code: string }[]>(
    "v_projects?select=code&state=eq.active&order=code&limit=1",
  );
  expect(project, "an active project").toBeTruthy();
  await page.goto(`/portfolio/projects/${project!.code}?tab=raid`);
  await settle(page);
}

test("a risk needs scores from 1 to 5", async ({ page }) => {
  await openProjectRaid(page);
  const open = page.getByRole("button", { name: "New risk", exact: true });
  await open.click();
  const form = page.getByRole("dialog", { name: "New risk" });

  // Focus starts in the first field.
  await expect(form.getByLabel("Risk", { exact: true })).toBeFocused();
  await page.keyboard.type("E2E out of range");
  await expect(form.getByLabel("Probability")).toHaveValue("");
  await expect(form.getByLabel("Score")).toHaveCount(0); // calculated

  await form.getByLabel("Probability").fill("9");
  await form.getByLabel("Impact").fill("9");
  await expect(form.getByRole("alert").first()).toContainText("whole number from 1 to 5");
  await form.getByRole("button", { name: "Add risk" }).click();
  await expect(form, "nothing is saved").toBeVisible();
  expect(await rest("risks?select=id&title=eq.E2E%20out%20of%20range")).toEqual([]);

  // Escape closes it and focus goes back to the button.
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  await expect(open).toBeFocused();
  await expectNoErrorBoundary(page);
});

test("Tab stays inside an open form", async ({ page }) => {
  await openProjectRaid(page);
  await page.getByRole("button", { name: "New risk", exact: true }).click();
  const form = page.getByRole("dialog", { name: "New risk" });
  await expect(form.getByLabel("Risk", { exact: true })).toBeFocused();
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(await form.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
});

test("a request keeps its cost, alignment and themes", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "Writes run at desktop width only");
  const title = `E2E request ${Date.now()}`;
  const query = `project_requests?title=eq.${encodeURIComponent(title)}`;
  await page.goto("/portfolio/requests");
  await settle(page);
  await page.getByRole("button", { name: "New request", exact: true }).click();
  const form = page.getByRole("dialog", { name: "New request" });
  await form.getByLabel("Request", { exact: true }).fill(title);
  await form.getByLabel("Whole-life cost").fill("50000");
  await form.getByLabel("Strategic alignment").fill("80");
  await form.getByLabel("Themes").fill("Teaching");
  await expect(form.getByLabel("Raw benefit")).toHaveCount(0); // from the draft benefits
  try {
    await form.getByRole("button", { name: "Add request" }).click();
    await expect(form).toHaveCount(0);
    await expect
      .poll(() => rest(`${query}&select=whole_life_cost,alignment,themes`))
      .toEqual([{ whole_life_cost: 50000, alignment: 80, themes: ["Teaching"] }]);
  } finally {
    await rest(query, { method: "DELETE" });
  }
});
