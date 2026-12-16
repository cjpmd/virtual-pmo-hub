# Improve homepage LCP

## Evidence

Real visitor readings for 9–16 December 2026 show sitewide LCP p75 of **5.00 seconds** (172 readings). The homepage has **5.62 seconds LCP p75 from 44 readings**, above the good threshold of 2.5 seconds. Its FCP p75 is **2.71 seconds from 44 readings**, above the good threshold of 1.8 seconds. Other individual pages have fewer than 30 LCP readings, so there is too little data to rank them reliably.

The homepage route currently returns a loading splash while the browser resolves the session. A browser check with JavaScript disabled confirmed that the initial page contains “Loading…” and no homepage heading. A JavaScript-enabled check identified the main product screenshot as the largest-contentful-paint candidate. This confirms a delayed discovery path; it does not establish how much of production LCP each delay contributes.

The screenshot already has dimensions and high fetch priority. The five lower-page tour images have no lazy-loading instruction, including the hidden tabs. The root also requests app fonts on public pages, in addition to the public-site fonts.

## One work package

Improve the homepage's initial content and image discovery without changing its appearance, authentication rules, records or database.

1. **Show the public homepage immediately.** Render public marketing content during session loading as well as when signed out, so it is present in the initial HTML. Keep the existing redirect to the portfolio once a signed-in session is confirmed. Protected pages and their guards remain unchanged.
2. **Discover the main screenshot earlier.** Add a homepage-only image preload matching the existing high-priority screenshot. Keep its dimensions and reserve its space. Do not assign high priority to other images.
3. **Reduce competing image downloads.** Lazy-load the lower-page product-tour screenshots, preserving their dimensions, keyboard navigation and tab content. Inactive screenshots should not compete with the main screenshot at initial load; a first visit to an uncached tab may require an image download.

Font delivery and private-page loading are excluded from this first package to keep the change focused. If LCP remains poor after publication, measure their contribution before a second package.

## Verification

- Check the homepage with JavaScript disabled: heading and main screenshot must be in the initial page instead of the splash.
- Check fresh-browser loading at 1280×1800 and 375px wide; verify the main image, navigation, demo link and product-tour tabs.
- Add a small regression test for showing public content during session loading and retaining the signed-in redirect, following the existing test setup.
- Check the automatic typecheck result, scripts typecheck where configured, existing tests with capped workers, lint and production build. Use the platform-supported typechecker rather than tsc.
- Keep an evidence note in the performance documentation and record the homepage rendering decision in AGENTS.md.
- No credentials will be requested. Signed-in end-to-end checking depends on an available authorised session; if unavailable, report that limitation separately from the regression test.
- After publication, compare real visitor LCP p75 with the baseline. Do not claim a production speed improvement from a local browser timing; require at least 30 fresh homepage readings to rate the result.

## Technical scope

Focused edits to `src/routes/index.tsx` and the image-loading attributes in `src/components/public-home.tsx`, plus a test alongside the existing tests and short documentation updates. Read the current test configuration and relevant specifications before implementation. No new packages, schema changes, authentication-provider changes or restyling.
