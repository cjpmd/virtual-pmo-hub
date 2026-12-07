// GL-23: a person whose session doesn't meet an organisation's "Require Microsoft sign-in" sees the
// "Sign in with Microsoft" screen instead of organisation setup. The test user signs in with a
// password and belongs to the demo organisation, which can't require Microsoft sign-in, so the
// responses that decide the screen are replaced: memberships come back empty (as RLS returns them
// for a blocked organisation) and my_microsoft_signin_blocks names the organisation. Every other
// request goes to the live project unchanged.
import { expect, expectNoErrorBoundary, settle, test } from "./fixtures";

test.describe("Require Microsoft sign-in (GL-23)", () => {
  test("a password session to a requiring organisation is asked to sign in with Microsoft", async ({
    page,
  }) => {
    await page.route(
      (url) =>
        url.pathname.endsWith("/rest/v1/organisation_members") && url.search.includes("is_demo"),
      (route) => route.fulfill({ json: [] }),
    );
    await page.route("**/rest/v1/rpc/my_microsoft_signin_blocks", (route) =>
      route.fulfill({
        json: [
          {
            organisation_id: "00000000-0000-4000-8000-000000000023",
            organisation_name: "Acme Health",
          },
        ],
      }),
    );
    await page.goto("/portfolio");
    await settle(page);
    await expect(page.getByRole("heading", { name: "Sign in with Microsoft" })).toBeVisible();
    await expect(page.getByText("Acme Health")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in with Microsoft" })).toBeVisible();
    await expect(page).not.toHaveURL(/\/signup\/setup/);
    await expectNoErrorBoundary(page);
  });

  test("with nothing blocked, the app opens as usual", async ({ page }) => {
    await page.route("**/rest/v1/rpc/my_microsoft_signin_blocks", (route) =>
      route.fulfill({ json: [] }),
    );
    await page.goto("/portfolio");
    await settle(page);
    await expect(page.getByRole("heading", { name: "Sign in with Microsoft" })).toHaveCount(0);
    await expectNoErrorBoundary(page);
  });
});
