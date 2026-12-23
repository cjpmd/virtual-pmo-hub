<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules

- Homepage session hints affect public-content presentation only: keep identical initial markup, detect saved or uncertain sessions before paint, and let Supabase resolve the authoritative redirect; this avoids a marketing flash without delaying new visitors. Derive the hint key from the configured client's endpoint and never edit generated auth integration files.
- Keep homepage presentation in `homepage-landing.tsx` and the standalone hint in `homepage-presentation.ts` so routing/session rules can be tested without importing a router-split route module.

- Keep the public marketing and legal URL inventory in `public/sitemap.xml` and its discovery link in `public/robots.txt`; review the static list when adding public content so private app and account pages remain excluded, and omit dates without authoritative page-specific change timestamps.

- Demo entry uses the public `/auth/demo` route and `joinDemoAsViewer` service backed only by the approved RPC, and refreshes organisation caches before opening the portfolio. A signed-out visitor needs no account: `/auth/demo` signs them in as an anonymous guest (`signInAsGuest`) first. Guests are only ever demo viewers: the database refuses them anything else (hint `guest_account`; migration `20261209092555_demo_guest_access`), they see only themselves among people, and `vpmo-prune-demo-guests` removes guests idle for 7 days. `/login` and `/signup` end a guest session first (`EndGuestSession`), so real accounts are always fresh; guests are never linked to accounts.

- Boards, forum details and meeting details share the existing governance/forum route and forum hooks; this preserves one source of forum data and access rules.
- Milestone approval edits use the shared MilestoneForm so type and required forum are saved together through the existing write helper.

- Read the relevant specification in `docs/design/` or `docs/*.md` before implementing a change — the written specification is authoritative.
- Read and write application records only through `src/services/`; components and routes must never query Supabase directly.
- Persist real records in Supabase only; do not add localStorage or mock-data persistence paths.
- Read health and RAG values from the database `v_*` views; never calculate health in browser code.
- Route all record mutations through the shared write helper so `updated_at` optimistic concurrency remains enforced.
- Treat portfolios, programmes, and projects as archivable records; never hard-delete them.
- Make every schema change in a new migration and never edit an existing migration.
- Before any database change, present the proposed SQL to the user and stop; apply it only after explicit approval.
- Every new tenant table must include `organisation_id` and `workspace_id`, use composite foreign keys to tenant-scoped parents, enable RLS, and follow the existing `private.my_workspace_ids(...)` workspace policy pattern.
  - Exception (approved in 2.1): organisation-scoped tables that describe the organisation itself rather than work inside a workspace have `organisation_id` only and use `private.my_org_ids(...)` policies. These are `organisation_members`, `organisation_subscriptions`, `organisation_invites`, `organisation_join_settings`, `organisation_join_domains`, `organisation_join_requests`, `billing_notices` (GL-6; service role only, so no policies) and `organisation_deletions` (GL-11; members read only the request columns, writes through definer RPCs and the service role) and `terms_acceptances` (GL-7 follow-up; written only by `accept_terms`, read by the person and the organisation's admins) and `governance_role_holders` (NHS-0, pending Chris's approval; PMO and admins write, members read) and `strategic_risks`, `strategic_risk_actions` and `strategic_risk_scores` (NHS-1 board assurance, pending Chris's approval; members read, PMO and admins write while the `assurance` module is on, action owners update their own actions, score history written only by trigger). Don't add `workspace_id` to them; any workspace link goes in a child table with composite foreign keys (e.g. `organisation_invite_workspaces`).
- Revoke execute from `public` and `anon` for every new private database function.
- Project sharing (GL-31): a new table with `project_id` that a project page shows also gets a second, permissive select policy `<table>_select_shared ... using (project_id = any ((select private.my_shared_project_ids())::uuid[]))`, or people a project is shared with won't see its rows; write policies that use `private.my_editable_project_ids()` (or RPCs that use `private.can_edit_project`) already include contribute shares. Decide project-page edit buttons from the project's permissions (`useProjectEditPermissions`), not the workspace role, so contribute shares get them.
- Every new table with `organisation_id` gets the read-only trigger (`create trigger zz_org_read_only before insert or update or delete on public.<table> for each row execute function private.enforce_org_writable()`), so writes stop when the organisation's trial or subscription lapses. `supabase/tests/read_only_mode.sql` fails if one is missing. Exempt (on that test's list): `organisation_subscriptions`, `audit_log`, `user_favourites`, `organisation_deletions` (GL-11: a read-only organisation must still be able to ask for deletion, and admins to cancel while it is pending) `notifications` (GL-13: a person's own inbox, written only by system jobs that skip read-only organisations; marking read must keep working) and `terms_acceptances` (GL-7 follow-up: an admin of a lapsed organisation must still be able to accept the terms to reach Subscription). Edge functions that write with the service role on a user's behalf call `requireWritable` (`supabase/functions/_shared/http.ts`) first.
- Regenerate `src/integrations/supabase/types.ts` after an approved schema change; never hand-edit generated database types.
- Keep changes focused; do not rewrite whole files or restyle pages outside the requested scope.
- Organisation purges and account closures bypass protective triggers only through `private.in_purge()` / `in_closure()`, a row in `private.privileged_ops` keyed to the current transaction that only `private.purge_organisation` and `public.close_my_account` write (GL-11). Never add a session setting or GUC that bypasses a guard; a new trigger that refuses a delete on an organisation table needs the `in_purge()` line, or `supabase/tests/organisation_purge.sql` fails.
- Business case status changes go only through SECURITY DEFINER RPCs with an explicit permission check; the version trigger blocks status edits from plain client updates (current_user = 'authenticated'), so no session setting can bypass it.
- Board columns take input in the New form and the item window only when marked `editable` (grid, form and window) or `panelEditable` (form and window), and every such column must be mapped in the board's `…InputFromBoard` and written by both its create and update service; otherwise what people type is lost. Give bounded numbers `min` / `max` so an out-of-range value is refused, never replaced.
- Hand-built side panels use `DialogPanel` (`components/ui/dialog-panel.tsx`) instead of a bare `role="dialog"` element, for focus, Escape and Tab.
