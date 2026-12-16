# Improve homepage LCP

## Evidence

Real visitor readings for 9–16 December 2026 show sitewide LCP p75 of **5.00 seconds** (172 readings). The homepage has **5.62 seconds LCP p75 from 44 readings**, above the good threshold of 2.5 seconds. Its FCP p75 is **2.71 seconds from 44 readings**, above the good threshold of 1.8 seconds. Other individual pages have fewer than 30 LCP readings, so there is too little data to rank them reliably.

The homepage route currently returns a loading splash while the browser resolves the session. A browser check with JavaScript disabled confirmed that the initial page contains “Loading…” and no homepage heading. A JavaScript-enabled check identified the main product screenshot as the largest-contentful-paint candidate. This confirms a delayed discovery path; it does not establish how much of production LCP each delay contributes.

The screenshot already has dimensions and high fetch priority. The five lower-page tour images have no lazy-loading instruction, including the hidden tabs. The root also requests app fonts on public pages, in addition to the public-site fonts.

## One work package

Improve the homepage's initial content and image discovery without changing its appearance, authentication rules, records or database.

1. **Show the public homepage immediately only when no saved sign-in is detected.** Include the public content in the initial HTML, but use a small homepage-only, before-paint check to keep it hidden behind the splash when the browser already holds the configured saved-session entry. This is a presentation hint, never proof of authentication: Supabase still resolves the session, and the existing signed-in redirect remains authoritative. If storage cannot be checked, or the editor preview may restore a session through its broker, conservatively retain the splash until the session resolves. Keep initial server/client markup identical; do not read browser storage in React render. Verify this approach under the app's script policy before implementation and stop if it cannot prevent a visible flash. Protected pages and their guards remain unchanged.
2. **Discover the main screenshot earlier.** Add a homepage-only image preload matching the existing high-priority screenshot. Keep its dimensions and reserve its space. Do not assign high priority to other images.
3. **Reduce competing image downloads.** Lazy-load the lower-page product-tour screenshots, preserving their dimensions, keyboard navigation and tab content. Inactive screenshots should not compete with the main screenshot at initial load; a first visit to an uncached tab may require an image download.

Font delivery and private-page loading are excluded from this first package to keep the change focused. If LCP remains poor after publication, measure their contribution before a second package.

## Verification

- Check the homepage with JavaScript disabled: public heading and main screenshot must be in the initial HTML. Without JavaScript, a browser-only saved sign-in cannot be detected or redirected.
- Check a fresh browser with no saved sign-in: public content appears before session resolution. Check a browser with a saved-session entry: the splash remains visible and marketing content stays hidden until resolution. Cover confirmed sign-in, stale/invalid entries, blocked storage and the preview broker path. Use controlled session responses for these presentation tests without claiming they verify real account authentication.
- Check fresh-browser loading at 1280×1800 and 375px wide; verify the main image, navigation, demo link and product-tour tabs.
- Add small regression tests for the no-saved-session, saved-session and unknown-storage presentation rules and retaining the signed-in redirect, following the existing test setup.
- Check the automatic typecheck result, scripts typecheck where configured, existing tests with capped workers, lint and production build. Use the platform-supported typechecker rather than tsc.
- Keep an evidence note in the performance documentation and record the homepage rendering decision in AGENTS.md.
- No credentials will be requested. Signed-in end-to-end checking depends on an available authorised session; if unavailable, report that limitation separately from the regression test.
- After publication, compare real visitor LCP p75 with the baseline. Do not claim a production speed improvement from a local browser timing; require at least 30 fresh homepage readings to rate the result.

## Technical scope

Focused edits to `src/routes/index.tsx`, a client-safe homepage presentation helper and minimal early-page script/style integration, and the image-loading attributes in `src/components/public-home.tsx`, plus tests and short documentation updates. Use the configured Supabase session storage key, not a hard-coded production project identifier; do not edit generated integration files or create another session store. Read the current test configuration and relevant specifications before implementation. No new packages, schema changes, authentication-provider changes or restyling.

The visitor readings do not distinguish new visitors from returning signed-in visitors; the proposed optimisation targets the no-saved-sign-in path rather than assuming all readings came from it.
