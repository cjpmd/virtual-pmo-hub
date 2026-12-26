# ORMO PMO — go-live plan for Claude Code

Source: platform audit of `main` at `3c77c64` (06/11/2026) and the live Supabase project
`xvdlmtkzfmbcegkmampz` (09/11/2026). Commit this file as `docs/go-live-plan.md` and add
`@docs/go-live-plan.md` to `CLAUDE.md` beneath `@docs/build-plan.md`.

## How to run this plan

- One work package per Claude Code session. Start a session with: `Work package GL-n from docs/go-live-plan.md.`
- The packages are in the order to run them. Where one depends on another, it says so.
- Branch `feat/gl-<n>`, open a PR, and merge only when everything in `CLAUDE.md` passes. Lovable publishes `main`, so merging is publishing.
- Packages marked **[DB]** stop twice: SQL to `docs/sql/gl-<n>-<name>.sql` first, then stop for approval; after approval, apply it as a migration, regenerate `src/integrations/supabase/types.ts`, then build the front end.
- Anything destructive follows the `CLAUDE.md` rule: its own section of the SQL file, run by me in the SQL editor.
- Measure database cost signed in, through RLS, as in `docs/perf.md`.
- Run e2e and SQL suites against a Supabase branch, or the local Postgres until we're on Pro (`supabase/tests/local/run.sh`), never production. Supabase branching needs the Pro plan.

---

### GL-1 Migration history reconciliation [DB]

```
Work package GL-1. The repo's supabase/migrations and production's migration history have
drifted (audit 09/11/2026):
- rb10_project_overview: repo 20261103180000, production 20261105163144.
- rb10_project_summary_phases: repo 20261106090000, production 20261106090956
  (production name rb10_project_summary_phase_id_phases).
- convert_request_to_project: repo 20261106100000, production 20261106140827.
- convert_request_fix (20261106142117) is on production with no file in the repo.
- grant_write_audit: repo 20261106120000, production 20261106143312.
- rb9_fix_create_report (repo 20261105090000) isn't in production's history, but its fix is
  live (create_report uses nullif): find which migration carried it.
- Three migrations are named by UUID (20261007211842, 20261007213413, 20261007213657,
  20261027162328): find what each does.
Use the Supabase tool read-only (list_migrations, and select from
supabase_migrations.schema_migrations for statements) to compare. Propose how to make the repo
reproduce production exactly: rename repo files to production's versions, add the missing file
from production's recorded statements, and descriptive names. Changes to
supabase_migrations.schema_migrations go in docs/sql/gl-1-migration-history.sql for me to run.
Don't apply anything. Stop for my review.
```
**Done when:** a fresh Supabase branch built from the repo has the same migration list and the same function definitions as production (spot-check `create_report`, `rb_project_summary`, `convert_request_to_project`).

**Done (09/11/2026):** verified on a fresh local Postgres from `main` `7380d02` (91 migrations, full
schema fingerprint and the three spot-checks match production); Supabase branching needs Pro.

### GL-2 Cron housekeeping [DB]

```
Work package GL-2. cron.job_run_details holds about 483k rows (156 MB) and grows by about 17k
a day, almost all from vpmo-health-refresh-queue (every 5 seconds, average 4 ms, max ~1 s).
Nothing purges it. Propose:
- A daily pg_cron job (vpmo-prune-cron-history, 03:30 Europe/London) deleting
  job_run_details rows older than 7 days, batched so it never holds a long lock. The first
  catch-up delete of the backlog goes in its own section for me to run in the SQL editor.
- A review of the queue drain: what writes to private.health_refresh_queue, how fast health
  needs to appear after an edit, and whether a 15–30 second interval (or a trigger that
  only schedules work when the queue is non-empty) is enough. Recommend with numbers.
Also prune net._http_response if pg_net isn't already doing it. SQL first, then stop.
```
**Done when:** the job exists, the backlog is cleared, and the run history stays roughly flat over a week.

**Notes from GL-2 (09/11/2026), done pending a week of flat run history:** migration
`20261109161632_gl_2_cron_housekeeping` (`docs/sql/gl-2-cron-housekeeping.sql`).
`private.prune_cron_history_batch(keep 7 days, batch 10,000)` deletes the oldest run history
by `runid`; the job `vpmo-prune-cron-history` runs at 02:30 and 03:30 UTC and only works when
it's 03:xx in Europe/London (pg_cron here schedules in GMT), committing after each batch, at
most 50 batches. The per-batch commit was tested on the local Postgres (4 batches, 4
transactions) and the command run by hand on production. `vpmo-health-refresh-queue` now runs
every 10 seconds (was 5): about 8,640 runs a day, so roughly 60k rows / 20 MB kept, and a writer
waits about 6 s on average (worst ~12 s) for "Updating health…". The backlog (~364k rows) was
deleted by hand on 09/11; the table stays at 156 MB on disk (owned by `supabase_admin`, so no
`VACUUM FULL`) and reuses the space. `net._http_response` needs nothing: pg_net purges it after
6 hours. Tick GL-2 when this stays roughly flat (60–70k rows, oldest 7–8 days ago, size
not growing) for a week from 10/11:

```sql
select count(*) as rows, min(start_time) as oldest,
       count(*) filter (where start_time < now() - interval '7 days') as over_7_days,
       pg_size_pretty(pg_total_relation_size('cron.job_run_details')) as size,
       (select max(start_time) from cron.job_run_details d
         join cron.job j using (jobid) where j.jobname = 'vpmo-prune-cron-history') as last_prune
from cron.job_run_details;
```

**Done (verified 16/11/2026):** the run history stayed flat for the week: 68,330 rows, oldest
09/11/2026, and the nightly prune (`vpmo-prune-cron-history`) succeeding.

### GL-3 Hide what isn't live, and remove client-specific copy

No database change.

```
Work package GL-3. A new customer sees things that don't work yet. Fix the copy and hide the
dead ends; don't delete the code behind them.
- "DTS" in customer-visible text: resources.index.tsx (page description), portfolio.index.tsx
  and portfolio.collections.tsx (meta descriptions). Use neutral wording. Grep the rest of
  src for DTS, Dundee and university-only wording in anything a customer sees.
- Setup wizard (signup.setup.tsx) step 3: remove the "Connect Microsoft 365" card; "Go to
  your portfolio" becomes the only next step.
- /connect-microsoft and the "Connect Microsoft 365" link in integrations-workspace.tsx: hide
  behind a feature flag in lib/features.ts (VITE_PLANNER_SYNC, off by default). With the
  flag off, the route redirects to /settings and Settings › Integrations says Planner sync is
  coming later.
- Settings › Notifications: hide the Email and Microsoft Teams switches and the digest
  setting (they do nothing until GL-13). Keep In-app.
- Delivery: hide the sprint and evidence-based forecast tabs and panels that only show
  NoSprintData, including SprintForecastPanel on the project overview, until Phase 3.
- Grep for any other user-visible "prototype", "simulated" or "demo only" wording outside
  the demo organisation and list it for me before changing.
Add or update e2e checks so the hidden items stay hidden.
```

**Done (09/11/2026):** "DTS" removed from page descriptions. `defaultSettings.organisation` is
blank; `orgDisplayNames` (`services/settings.ts`) falls back to `organisations.name` for a blank
name or short name (sidebar, committee packs, report covers, dashboards), and a short name is no
longer derived from the first three letters. Flags in `lib/features.ts`: `VITE_PLANNER_SYNC`
(off: `/connect-microsoft` redirects to `/settings`, Settings › Integrations says Planner sync
is coming later) and `VITE_SPRINT_DELIVERY` (off: no project Delivery tab, `?tab=delivery` opens
Overview). The setup wizard's Microsoft 365 card is gone; Settings › Notifications shows In-app
only. e2e: `e2e/hidden-features.e2e.ts`.

**GL-3 follow-up (18/11/2026), not merged:** no database change. With `VITE_PLANNER_SYNC` off, the
New project sheet's Task source step offers only Native tasks ("Microsoft Planner sync is coming
later"), so new projects are always `native`. Projects already stored as `planner_basic` /
`planner_premium` (13 on production on 18/11/2026, all in ORMO, none archived: 7 Basic, 6 Premium)
keep their stored value but read as native through `effectiveTaskSource` /
`effectiveTaskSourceValue` (`services/work-items.ts`): Plan › Tasks shows no "Planner sync not
connected yet", no Open in Planner link and no Premium locks; the project header and overview
panel Tasks chip say "Managed in ORMO PMO"; the Issue task sheet shows no Planner message. Turning
the flag on restores the stored source everywhere. Tests: `services/work-items.test.ts`, e2e
`e2e/hidden-features.e2e.ts` (not run: e2e stays off production).

### GL-4 Read-only when a trial or subscription lapses [DB]

```
Work package GL-4. private.organisation_is_writable (migration 2_3_stripe_billing) exists
but nothing calls it, so expired trials and canceled, unpaid or long past-due subscriptions
keep full write access. Propose (SQL first, then stop):
- private.assert_org_writable(org uuid) raising errcode P0001 with hint 'org_read_only' and
  a plain message.
- Enforcement through BEFORE INSERT/UPDATE/DELETE triggers on every organisation-scoped
  table, so SECURITY DEFINER RPCs are covered as well as direct writes (47 definer RPCs per
  the advisor). Inventory the tables; for those without organisation_id, say how the trigger
  finds the organisation. One generic trigger function if possible.
- Writes that must still work when read-only: organisation_subscriptions and webhook event
  tables (service role), auth/profile updates, removing members and changing a paid member to
  viewer (so an admin can get under their seat count), Settings › Subscription, and system
  jobs that keep data correct (health refresh, snapshots, metric history). Say how you tell a
  system write from a user write (auth.uid() null / role).
- System jobs that create new user-facing work should skip read-only organisations: say which
  (scheduled report packs at least).
- Fix a gap in the function: a 'trial' organisation with trial_ends_at null is writable
  forever (production has one: "VPMO Test Outsider Org"). Backfill trial_ends_at for any
  trial row missing it, and make create_organisation always set it.
- Demo plan stays writable as now.
- Client: map hint 'org_read_only' to a friendly toast in services/service-error.ts.
- Tests: supabase/tests/read_only_mode.sql covering expired trial, canceled, unpaid, past_due
  inside and beyond 14 days, resubscribe restores writes, a definer RPC refused, member
  removal allowed, and reads and exports still working.
- Measure the cost on signed-in writes and reads as in docs/perf.md.
Nothing is ever deleted.
```

**Done (10/11/2026):** migration `20261110093319_gl_4_read_only` (`docs/sql/gl-4-read-only.sql`).
`private.organisation_is_writable` is null-safe now (a trial with no end date, or past_due with
no period end, is read-only); the default of writable applies only with no subscription row. The
Outsider org's missing trial end was backfilled to 24/11/2026, the E2E 2.1 organisation's trial
runs to 10/11/2027, and a constraint stops any trial without an end date. One trigger,
`zz_org_read_only` (`private.enforce_org_writable`), on the 136 tenant tables and
`organisations`; exempt: `organisation_subscriptions`, `audit_log`, `user_favourites` (and
`profiles`). A write is the system's when there's no signed-in user and the caller isn't anon
(cron, service role). While read-only, allowed by row shape: removing members, stepping down to
viewer, revoking invites, viewer invites (create, resend, accept), declining join requests and
approving them as viewer. Storage insert / update / delete policies check the organisation in
the path (members get the friendly error, outsiders a plain refusal). Scheduled pack drafts skip
read-only organisations. `public.organisation_writable(org)` for edge functions and GL-5.
`report-distribute` and `report-ai-summary` (version 2) check it before their service-role work;
the other edge functions don't need to (audit in the SQL file). Client: `read_only` error kind
in `services/service-error.ts`. Tests: `supabase/tests/read_only_mode.sql` (44 checks, local).
Cost: about 0.035 ms a row, 0.11 ms on a warm hosted update (`docs/perf.md`).

### GL-5 Trial and read-only banners

After GL-4. No database change expected.

```
Work package GL-5. Add a banner in the app shell, reading organisation_subscriptions through
services/billing.ts:
- Trial: "N days left in your trial", with Subscribe for admins (to Settings › Subscription).
  Stronger styling at 3 days or fewer.
- Read-only (trial ended, or subscription lapsed per private.organisation_is_writable logic,
  exposed as a field on the existing subscription read or a small RPC): "This organisation is
  read-only" with Subscribe for admins and "Ask your admin to subscribe" for everyone else.
- Past due within the grace period: "Payment failed — update your card by <date>" for admins.
- Nothing for the demo organisation or an active subscription.
- A useOrgWritable() hook; use it to disable the main create and edit buttons in Portfolio,
  Delivery, Governance and Benefits when read-only. List where you applied it.
Light and dark, desktop and 375 px. e2e: a trial org shows days left; a read-only org shows
the banner and a disabled New project button.
```

**Done (10/11/2026):** no database change. `services/billing.ts`: `getOrgWritable` (the GL-4
`organisation_writable` RPC, any member), `getSubscriptionStatus` (admins only, by RLS) and the
pure `accessBanner`, in priority order: nothing for demo; read-only (everyone: Subscribe for
admins, "Ask your admin to subscribe" for others); then admins only: past due inside the 14-day
grace ("update your card by <period end + 14 days>", Update card opens the Stripe portal), a
subscription set to cancel ("ends on <date> — read-only after that", Keep subscription opens the
portal; active or trialing), and a running trial ("N days left", stronger at 3 or fewer).
Members see no trial or payment banner (they can't read the subscription row; decided against an
RPC for them). `hooks/use-org-access.ts`: `useOrgAccess`, `useOrgWritable` (true while loading)
and `useProjectEditPermissions` (a project's permissions, all false while read-only). The banner
(`components/org-access-banner.tsx`) sits under the shell header; a write refused as read-only
(`router.tsx`) and the return from checkout refresh it. Disabled while read-only, with a tooltip
(`ReadOnlyTip`): New project and Issue task (Projects), New portfolio, New programme, programme
Edit / Close / Reopen / Archive and project Edit / ⋯ menu (`entity-management.tsx`), Issue task
and task edits (Plan › Tasks), New milestone (milestones board read-only), New report, New
decision (Decisions register and project decision log). Read-only through
`useProjectEditPermissions` / `useOrgWritable`: every project-page tab's `canEdit` (status
reports, RAID, gates, escalations, approval gates, links, dependencies, decisions), the Decisions
register and the Benefits register. The "Add milestone" links on the overview only navigate, so
they stay. e2e: `e2e/org-access.e2e.ts` replaces the membership, workspace-role,
`organisation_writable` and subscription responses (a real org can't be made read-only on
production).

### GL-6 Trial-ending and payment emails [DB]

After GL-4.

```
Work package GL-6. Organisation admins get no warning before a trial ends or access changes.
Propose:
- billing_notices (organisation_id, kind, period_key, sent_at, recipient count, error),
  unique on (organisation_id, kind, period_key) so jobs re-run safely.
- Kinds: trial_ending (3 days before trial_ends_at), trial_ended, payment_failed (from
  stripe-webhook on invoice.payment_failed, once per invoice), read_only (when a past_due
  grace period ends or a subscription is canceled or unpaid).
- A daily pg_cron job (08:00 Europe/London) that finds what's due and calls a new edge
  function send-billing-notice through Vault secrets, as report-notify does.
- Emails through supabase/functions/_shared/email.ts and email-templates.ts (Resend, sender
  "ORMO PMO <invites@ormo-pmo.originoverthrow.com>"), to every organisation admin, with a link
  to Settings › Subscription.
- Tell me which Stripe customer emails to switch off in the dashboard to avoid duplicates.
SQL first, then stop.
```

**Done (10/11/2026); the daily job sends once the Vault secret `billing_notice_url` exists:** migration `20261110102132_gl_6_billing_notices`
(`docs/sql/gl-6-billing-notices.sql`). `billing_notices` (service role only, on the AGENTS.md
organisation-only list), unique on (organisation, kind, period_key). The daily job
`vpmo-billing-notices` (07:00 and 08:00 UTC, works only at 08:xx London) queues `trial_ending`
(3 days or less, never subscribed), `trial_ended` and `read_only` (both within 7 days of
happening), then calls `send-billing-notice` through pg_net (URL in the Vault secret
`billing_notice_url`, key from `report_notify_service_key`). `stripe-webhook` (version 14) queues
`payment_failed` for renewal invoices (`billing_reason` `subscription_cycle`), once per invoice,
and sends it at once. Every notice is re-checked when sent (`still_applies`); admins whose address
Resend last reported as bounced or suppressed (`organisation_invites.email_status`) are skipped and
counted (`skipped_count`), and a notice with nobody left is `skipped`; five failed runs make it
`failed`. Also: `organisation_subscriptions.status_changed_at` (trigger), and the past_due grace now
runs 14 days from the failed payment (`private.past_due_grace_ends_at`), not from
`current_period_end`, which Stripe has already moved to the end of the unpaid period; GL-5's
"update your card by" date follows. "VPMO Test Outsider Org" has a year of trial so its test admin
gets no email; Originoverthrow is unchanged (trial ends 12/11). Tests:
`supabase/tests/billing_notices.sql` (36 checks, local) and `read_only_mode.sql` (46),
`_shared/billing-notices.test.ts`, `_shared/service-role.test.ts`.
`send-billing-notice` (verify_jwt on) accepts any token whose `role` claim is `service_role`: the
Vault key is the legacy service-role JWT and no longer equals the runtime's
`SUPABASE_SERVICE_ROLE_KEY`. `report-notify` compared the strings too: fixed in the GL-6
follow-up below.
Stripe dashboard: switch off "Send emails when card payments fail"; keep receipts, the 7-day
trial reminder (only Stripe trials carried over at checkout), upcoming renewals, expiring cards and
the 3D Secure link.

**GL-6 follow-up (10/11/2026):** `report-notify` compared the caller's key with the runtime's
`SUPABASE_SERVICE_ROLE_KEY`, but the Vault secret `report_notify_service_key` is the legacy
service-role JWT, which no longer matches. Every call from the cron job (`vpmo-report-notify`,
every 15 minutes, via `private.trigger_report_notify`) got 403, so no draft-pack-ready email went
out. It now uses `_shared/service-role.ts` like `send-billing-notice`: verify_jwt stays on (the
gateway checks the signature) and the function accepts a token whose `role` claim is
`service_role`, or the runtime key itself. Deployed as `report-notify` version 2. Checked on
production: the only database functions that call an edge function with the Vault key are
`private.trigger_report_notify` and `private.run_billing_notices`; no other edge function compares
keys (the rest only use `SUPABASE_SERVICE_ROLE_KEY` to build their own client). Proof: the call
from the database with the Vault URL and key answers 200; one test notice queued on the withdrawn
"Portfolio Report Test" report (demo organisation), addressed only to Resend's test inbox
`delivered@resend.dev`, was sent and marked sent by `private.trigger_report_notify()`, leaving
the queue empty. That test row stays in `report_notifications` (sent).

### GL-7 Terms, Privacy, DPA and Security pages

No database change. **Draft copy for my legal review: don't merge to main until I say so.**

```
Work package GL-7. /terms and /privacy are SitePlaceholderPage; /security has TODOs. Write
UK-law drafts for a B2B SaaS sold per seat by card through Stripe, with a 14-day free trial,
read-only on lapse and no deletion of customer data:
- Terms of service: accounts and admins, trial, seats and billing (£10 per seat per month or
  £100 per year, excl. VAT, viewers free), read-only on non-payment, acceptable use, customer
  data ownership, AI drafting caveats, availability, liability cap, termination and export,
  governing law Scotland.
- Privacy policy: what we collect (account, usage, customer content, billing via Stripe),
  lawful bases, retention, international transfers, user rights, contact, ICO complaint.
- /dpa: a Data Processing Agreement page (UK GDPR Article 28) with a subprocessor list,
  printable to PDF with print CSS. Link it from the footer, Pricing and Security.
- Subprocessors: Supabase (find the project's region with the Supabase tool), the web host
  (Lovable today), Resend, Stripe, Microsoft Entra (sign-in only), Anthropic (AI drafting),
  Cloudflare if Turnstile is on.
- /security: fill the hosting and database region TODOs from what you can confirm; leave the
  Entra region as a TODO for me if you can't confirm it.
Use [[placeholders]] for anything you don't know (legal entity name, company number,
registered address, ICO number, contact email) and list them in your summary. Keep the
existing site styling. "Last updated" date on each page.
```

**Live as a pre-review draft (10/11/2026), awaiting legal review:** placeholders filled (ORMO PMO
is a trading name of OriginOverthrow, also in the site footer, ICO registration pending, support address for contact and privacy,
liability: nil during the trial, paid capped at the lesser of 12 months' fees and £1,000;
30-day deletion periods). `[[solicitor to confirm …]]` markers are hidden on the pages and
listed in `docs/legal-drafts/solicitor-checklist.md`; `lib/legal.test.ts` fails if any other
`[[…]]` is left. First draft: `/terms`, `/privacy` and the new
`/dpa` (Article 28, incorporated by reference in the Terms, prints A4 portrait) share
`components/marketing/legal-page.tsx`; [[placeholders]] show highlighted. One subprocessor list,
`data/subprocessors.ts`, feeds `/security`, `/privacy` and `/dpa` (checked: Supabase eu-west-2,
Resend eu-west-1, Stripe account in GB so Stripe Payments UK Ltd; Anthropic added; Cloudflare
left out while Turnstile is off). The DPA is linked from the footer, Pricing, Security and the
sign-up form ("By creating an account you agree to…"). Email sign-up records `terms_version`
and `terms_accepted_at` in the auth user metadata (`lib/legal.ts` `TERMS_VERSION`); Microsoft
sign-up records nothing yet. Tick GL-7 after the legal review.

**GL-7 follow-up built (16/11/2026); applied 16/11/2026, not merged:** migration
`20261116142056_gl_7_terms_acceptances` (`docs/sql/gl-7-terms-acceptances.sql`), tested on the local
Postgres only. `public.terms_acceptances` (organisation, person, terms version, accepted_at, method,
recorded_at; unique per organisation, person and version) is written only by the definer RPC
`accept_terms(org, version, method)`: `organisation_setup` (the admin ticks "I accept the Terms and
the DPA on behalf of …" on `/signup/setup`'s Lifecycle step, email and Microsoft sign-ups alike),
`signup_form` (the email form's `terms_version` in the auth metadata, which must match; its
`terms_accepted_at` becomes `accepted_at`) and `sign_in_prompt`. People read their own rows,
organisation admins all of the organisation's; nobody edits or deletes them (a trigger refuses both
except during a purge). No read-only trigger (exempt like `audit_log`). The app checks once per
organisation after sign-in (`components/auth/terms-gate.tsx`): no record of the current
`TERMS_VERSION` → recorded silently from the sign-up form when it matches, else a prompt before the
app opens (fails open if the check can't be read). Changing `TERMS_VERSION` asks everyone again.
Closure keeps the rows (they point at the "Former member" tombstone and hold no name or email);
the organisation purge deletes them with the organisation; the GL-11b export includes them (catalog).
Tests: `supabase/tests/terms_acceptances.sql` (21), `account_closure.sql` (83), `cross_tenant.sql`
(fixture row and three `accept_terms` cases), `read_only_mode.sql`, `services/terms.test.ts`.
Applied to production 16/11/2026 (recorded `20261116142056`; `accept_terms` md5-identical to the
local build; RLS on, no insert for `authenticated`, `accept_terms` closed to `anon`). Decided: no
acceptance summary is kept when an organisation is purged.

### GL-8 Sector choice and financial-year defaults [DB]

```
Work package GL-8. Every new organisation gets university and IT defaults from
private.seed_org_defaults (latest in migration auth_email_microsoft): "Student experience"
and "Research" benefit categories, Infrastructure / Service Desk teams, and an August
financial year in the wizard. Propose:
- A sector step in the setup wizard: University, Public sector, General.
- create_organisation gains the sector (stored in organisations.settings.sector). Adding a
  parameter creates a new signature: keep the old one working as a wrapper, or tell me what
  must be dropped and put that in its own section.
- seed_org_defaults by sector: University keeps today's values; Public sector and General
  get neutral teams, benefit categories, project types, forum names and tier wording.
  Show me the lists before building.
- Financial-year default follows the sector (August university, April public sector,
  January general); the user can still change it.
SQL first, then stop. e2e: a General organisation has no university wording in Settings.
```
**Done (10/11/2026):** migration `20261110113630_gl_8_sector` (`docs/sql/gl-8-sector.sql`).
`organisations.settings.sector` (`university` | `public_sector` | `general`, check constraint);
backfilled Originoverthrow `general`, the other three `university`; missing reads as university.
`create_organisation` has a new signature with a required `p_sector` (financial year defaults to
August / April / January); the old six-argument one is kept as a wrapper that passes University.
`private.sector_org_settings(sector)` sets the optimism bias, financial year, tier wording
(`settings.tiers`) and sector; `seed_org_defaults` seeds teams, benefit categories, project types,
business units and forums by sector (lifecycle unchanged). `data/sectors.ts` mirrors the SQL. Setup
wizard: a Sector step before Region and money. Settings › Organisation: Sector, shown to everyone,
admins edit (the existing role-scope trigger); it only steers Restore default tiers, Reset all
settings and a "Suggested for …" hint on the financial year; it never rewrites lists. Shipped
`defaultSettings` and the fallback tiers are now General. The appraisal panel lists the first three
configured optimism-bias entries. Tests: `data/sectors.test.ts`; e2e `e2e/sector.e2e.ts` (replaces
the organisation and lookup responses; not run: e2e stays off production). Checked on the local
Postgres: one organisation per sector, old signature, unknown sector refused.

**Note from GL-3:** `components/appraisal-panel.tsx:196` hard-codes "Student experience" (with
Efficiency and Income) as a category name in the appraisal logic; make it sector-aware. The
benefit categories, business units and lists in `data/settings-data.ts` `defaultSettings` are
still university values (the organisation name, short name and support contact were blanked in
GL-3).

### GL-9 Start with sample data [DB]

After GL-8.

```
Work package GL-9. Optional "Start with sample data" switch in the setup wizard, off by
default. Propose a SECURITY DEFINER RPC seed_sample_data(org) that creates a small portfolio,
a programme and four or five projects with tasks, milestones, a risk, an issue, a decision,
a benefit and a status report, enough to make Home, Portfolio, Governance and Benefits look
alive. Every row is marked as sample (propose how: a flag or a tag) and shows a "Sample"
chip. "Remove sample data" in Settings archives it (never deletes). Neutral, sector-aware
wording from GL-8. Sample projects don't count towards anything billed. SQL first, then stop.
```

**Done (10/11/2026):** migration `20261110120047_gl_9_sample_data` (`docs/sql/gl-9-sample-data.sql`).
`is_sample` (default false) on portfolios, programmes, projects, work_items, milestones, risks,
issues, decisions, benefits and status_reports. `seed_sample_data(org)` (admin only; refused with
hint `sample_exists` while sample data is active, and by GL-4 when read-only) seeds a sector-worded
"Sample portfolio": one programme, five projects (phases 1–5, one proposed), 16 tasks, 8
milestones, a risk, an issue, a pending decision, a benefit and green / amber / red status reports,
owned by the admin's own resource; no people, members or invites, so seats are unaffected.
`remove_sample_data(org)` archives the hierarchy and closes the open risk and issue, withdraws the
decision and closes the benefit; nothing is deleted, and sample data can be added again. Report
builder: `private.compute_inclusions` never auto-selects a sample project (create, refresh, pin,
publish and the scheduled pack drafts all go through it); pinned ones stay, with a Sample chip in
the selection panel and on the pack. The scope metrics carry `is_sample` for the panel's preview.
Front end: "Start with sample data" switch (off) on the wizard's Lifecycle step;
Settings › Data › Sample data (admins: Add when none is active, else Remove); Sample chip
(`components/sample-badge.tsx`, ids from `services/sample-data.ts`) on the portfolio, programme and
project headers, the portfolio manager, the projects, programme and programme-projects boards, and
the risk, issue, decision and benefit registers (`BoardWorkspace` `titleAdornment`). Cross-project
task and milestone lists hide archived projects' items: task overview, My Work, My Timeline and
the notification feed (`listPortfolioTasks`), the milestones board, dashboard widget and programme
page (project ids from `v_projects`) already did; issued tasks (`loadIssuedTasks`) now do too.
Tests: `supabase/tests/sample_data.sql` (25 checks, local), `services/sample-data.test.ts`,
`evaluateRules.test.ts`, e2e `e2e/sample-data.e2e.ts` (replaces the is_sample reads; not run: e2e
stays off production).

**GL-9 follow-up (to do) [DB]:** published packs don't store whether a deep-dive project is sample.
The signed-in viewer works it out from the live `is_sample` flag (`ReportViewer.tsx`), but the
public print link (`/report-print/<id>?token=`, `report_snapshot_by_token`, anon) and the PDF made
from it have no access to that flag, so they show no Sample chip. Fix: in `public.publish_report`
(latest definition in `20261104150000_rb7_batched_block_data`), add `'is_sample', p.is_sample` to
each entry of the snapshot's `meta.deep_dives`, so the flag is frozen with the pack like the code
and name. Then read `project.is_sample` from the snapshot in `report-print.$reportId.tsx` and
`ReportViewer.tsx` (falling back to the live flag for packs published before the change, where it's
absent), and drop the viewer's live lookup for snapshots that carry it. Snapshots stay immutable:
older packs aren't rewritten. SQL first, then stop; test on the local Postgres that a published pack
with a pinned sample project carries `is_sample: true` and that the print route shows the chip.

**GL-9 follow-up built (12/11/2026); applied 15/11/2026, not merged:** migration
`20261115152734_gl_9_snapshot_sample` (`docs/sql/gl-9-snapshot-sample.sql`): `publish_report` replaced
with one change, `'is_sample', p.is_sample` on each `meta.deep_dives` entry. `snapshotFrom`
(`hooks/use-report-snapshots.ts`, used by the viewer and the public print route) reads it as
`isSample`, so the print route and its PDF show the Sample chip for packs published from now on;
`ReportViewer` uses the stored flag and loads the live sample ids only when an older pack's
deep-dive lacks it. Tests: `supabase/tests/sample_data.sql` (27 checks: a published pack records the
pinned sample project as sample and the real one as not), `use-report-snapshots.test.ts`; the report
suites pass as on main. Types unchanged. Applied to production 15/11/2026 (recorded
`20261115152734`; `publish_report` md5-identical to the local build, grants unchanged).

### GL-10 Cross-tenant security suite [DB tests only]

```
Work package GL-10. Before a second real customer, prove organisation A can't read or write
organisation B's data. supabase/tests/rls_matrix.sql has one outsider; tenant_guard.sql
covers some cases. Build supabase/tests/cross_tenant.sql:
- Two organisations, each with an admin, a contributor and a viewer.
- Every public table with RLS: B's users see none of A's rows and can't insert, update or
  delete them (generate the table list from pg_class, so new tables are caught).
- Every function in public executable by authenticated (generate from pg_proc): an explicit
  call with A's ids as B's admin must fail or return nothing. A meta-check fails the suite
  if any such function has no case, so new RPCs can't slip through.
- Storage buckets and report print tokens: B can't fetch A's objects or snapshots.
Run on the local Postgres or a branch. Report any leak as a finding and stop before fixing it.
```

**Done (10/11/2026), no leaks found:** `supabase/tests/cross_tenant.sql`, run with
`supabase/tests/local/run.sh migrate && run.sh seed && run.sh cross` (about 10 s, 6,969 checks,
all rolled back). Organisation A is the seeded organisation with the most projects; B is created
through `create_organisation` and `seed_sample_data`; each gets a throwaway admin, contributor and
viewer. Both are made writable first (active subscription, trial end in the future) and checked
with `private.organisation_is_writable`; a refusal with hint `org_read_only` anywhere is a SETUP
failure, so the GL-4 trigger can't produce a false pass.
- Coverage: a generic filler (foreign keys resolved from each organisation's own rows, values
  from CHECK constraints and enums) plus 22 hand-written rows gives both organisations a
  row in every RLS table with `organisation_id`; the suite fails if one stays empty, so a new
  table either fills on its own or needs a row in `pg_temp.ct_fill_hand`. Other meta-checks: every
  public table has RLS, every view is `security_invoker`, every public table and view without
  `organisation_id` has a case, no `private` table is readable by `authenticated` or `anon`, every
  public function `authenticated` can run has a case (and no case is stale), and `anon` can run
  only `get_invite_preview` and `report_snapshot_by_token`.
- Tables and views (B's three users and anon against A; A's three users against B): no row
  visible; a filtered update or delete touches none; a blind update or delete (no WHERE, so only
  the UPDATE / DELETE policy applies) changes no other organisation's row (the actor's own rows
  are removed first, undone afterwards); inserting a copy of a row, and the copy with its nullable
  parent links cleared, is refused. Errors PostgreSQL raises only after the RLS check (unique,
  foreign key, CHECK, NOT NULL) count as leaks. 939 of the inserts are refused by the tenant guard
  (23503 "not found or not visible") before RLS runs: nothing is written, but RLS isn't what
  stopped them. `organisations`, profiles of A-only members and both webhook tables are checked too.
- Functions: 77 cases for the 69 public functions, called as B's admin with A's ids. Each must
  fail or return nothing, and A's data (hashed table by table) must be unchanged and B must gain no
  membership in A. `own` cases (create_organisation, join_demo_as_viewer, find_joinable_organisations,
  my_workspace_roles, report previews that echo their input …) may return data but none of A's ids;
  `like_unknown` cases (get_portfolio_overview, report_permissions) must return exactly what they
  return for random ids.
- Storage: B can't read, update, delete or upload A's objects in any of the five buckets (paths as
  the app writes them), or upload at A's document path. Print tokens: B's token, a wrong token and
  no token don't open A's snapshot; A's own token does (control).
- The suite was checked against deliberate leaks in a throwaway transaction (a permissive select,
  update, delete and insert policy, a storage policy, a definer function, a new RPC without a
  case): each was reported.
Not covered: what service-role code does (edge functions and Netlify `report-pdf`; see the
follow-up below) and hosted Storage behaviour such as signed URLs (the local shim stands in for
`storage.objects`; its policies are the real ones from the migrations). Sharing through
`entity_shares` is a deliberate cross-organisation grant: the fixture shares only with a third
organisation, and partner access needs its own positive tests. Found, not changed:
`create_organisation('Name', 'general')` with two positional arguments is ambiguous between the
GL-8 signature and the old wrapper (the app passes named arguments); `reports_phase6.sql` fails
locally because the shim has no `vpmo-report-notify` cron job.

**GL-10 follow-up: new partner shares paused (16/11/2026, applied, not merged):** migration
`20261116143810_gl_10_pause_entity_shares` (`docs/sql/gl-10-pause-entity-shares.sql`). A trigger refuses
every new `entity_shares` row while `private.entity_sharing_settings.enabled` is false (shipped false),
as the owner or the service role too; existing shares, and updating or revoking them, are unchanged.
Production had 0 shares. Turn it back on in the SQL editor once the partner-sharing fixes are applied:
`update private.entity_sharing_settings set enabled = true, changed_at = now();`. The seed and the
GL-10 fixture switch it on inside their own transaction. Test: `supabase/tests/entity_shares_paused.sql`.

**GL-10 follow-up: service-role code audit (done 10/11/2026).** Each function that uses the
service role (or a shared secret) was read, with the SQL of every RPC it calls, to check it
confirms the caller's organisation membership (and role) before acting on an organisation's data,
and only on the records that check covered. Every service-role-only RPC they call
(`issue_invite_token`, `mark_invite_sent`, `record_invite_email_id`, `claim_join_request_notification`,
`record_invite_email_event`, `issue_report_print_token`, `record_report_event`,
`report_distribution`, `pending_report_notifications`, `mark_report_notification_sent`,
`pending_billing_notices`, `mark_billing_notice`) is closed to `authenticated`.
- `report-publish` **pass**: `publish_report` runs first under the caller's JWT (PMO in the
  report's workspace or the forum's secretary, report approved or an ad hoc draft); the print token,
  `record_report_event` and signed URL run only after it succeeds, for that report only. A second
  call on a published report fails, so it can't re-trigger sending.
- `report-distribute` **pass**: `report_permissions.can_publish` as the caller, the organisation
  read from the report through the caller's RLS (not the request), then `requireWritable`, before
  any service-role step.
- `report-ai-summary` **pass**: no service role at all; `can_edit`, `requireWritable` and the daily
  limit gate the Anthropic call.
- `send-invite` **pass**: `create_invites` / `resend_invite` (admin checks in SQL) run as the
  caller; the service-role calls use only the invite ids they returned or accepted, and
  `issue_invite_token` refuses accepted, revoked, expired or already-tokened invites.
- `notify-join-request` **pass**: `claim_join_request_notification` matches only a pending request
  whose `profile_id` is the caller, once; recipients are that organisation's admins.
- `manage-subscription`, `create-checkout-session`, `create-portal-session` **pass**: the caller's
  admin membership of the body's organisation is checked before any service-role read, write or
  Stripe call; Stripe calls use the ids stored for that organisation.
- `stripe-webhook` **pass, one low finding (fixed)**: the Stripe signature is checked first and
  events are idempotent on id, but `syncSubscription` took the organisation from subscription or
  customer metadata before the stored mapping, without cross-checking. Fixed: the stored
  `stripe_customer_id` mapping now wins; metadata is used only when no mapping exists; a mismatch, or
  a customer mapped to two organisations, is logged and nothing is written
  (`_shared/stripe-org.ts`, unit-tested). Deployed as `stripe-webhook` version 15 (10/11/2026;
  production had one mapped customer and no duplicates); an unsigned request gets 400.
- `resend-webhook` **pass**: Svix signature checked first (constant time, 5-minute window),
  idempotent on svix-id, writes only delivery status to the invite with the matching stored Resend
  email id.
- `report-notify`, `send-billing-notice` **pass**: service-role tokens only (`isServiceRoleRequest`
  behind verify_jwt); recipients are worked out in the database from the queued row's own
  organisation (users can only read those queues).
- Report roles (forum secretary / chair) come from `resources.profile_id`, which has a foreign key
  to `organisation_members`, so they only ever name a current member.
- Netlify `report-pdf` **fail (fixed)**: anyone holding `REPORT_PDF_SECRET` could make headless
  Chromium open any `app_url` (SSRF) and store whatever it rendered as any published report's PDF,
  which is then attached to the forum emails; the print token was only checked by the print page.
  Fixed (`netlify/lib/report-pdf-guard.ts`, unit-tested): `app_url` must be one of
  `REPORT_PDF_ALLOWED_ORIGINS` (comma-separated, default `https://pmo.originoverthrow.com`; parsed
  origins compared, credentials refused) and the page URL is built from that origin; the token is
  checked with `report_snapshot_by_token` before anything is rendered or stored (403 otherwise);
  the secret is compared in constant time. Server PDF stays off (`REPORT_SERVER_PDF`); nothing is
  deployed to Netlify. Add preview hosts to `REPORT_PDF_ALLOWED_ORIGINS` there if they need it.
- Deployed vs repo (10/11/2026): all 12 edge functions on production were fetched and diffed. Every
  entrypoint is byte-identical to the repo. Shared modules differ only where a function was
  deployed before a later change it doesn't use: `report-publish`, `send-invite`,
  `notify-join-request` and `manage-subscription` carry `_shared/http.ts` from before
  `requireWritable` (GL-4); `send-invite` and `notify-join-request` carry `_shared/email-templates.ts`
  from before `layout` was exported (GL-6); `send-billing-notice` carries `_shared/service-role.ts`
  with an older header comment (code identical). No redeploy needed for those.

**GL-10 follow-up: partner sharing (16/11/2026), tests only, not merged: 16 findings, not fixed.**
`cross_tenant.sql` section 5 shares a published pack of A with B (`entity_shares`, `hidden_block_keys
= {risks}`; blocks: one visible, one partner-unsafe, one hidden by key), plus a shared draft and an
unshared pack, then counts every RLS table and view as B's admin, contributor and viewer. Allowed:
the shared report row, its one visible snapshot and the share rows. Then a project share (B builds
a pack over it), then revoke. Results: `report_permissions` and the revoke are correct (nothing
visible after revoke, drafts and unshared packs never visible, no metric snapshots). Findings (each
for all three of B's users unless noted):
- F1 `report_narratives`: every narrative of the shared pack, including those of partner-unsafe and
  `hidden_block_keys` blocks (policy is `can_view_report` only; RB-30 filters only snapshots).
- F2 `report_inclusions`: every included project of the pack, including projects not shared, with
  their selection reasons and severity.
- F3 `report_events`: the pack's event history (actors, payloads).
- F4 `report_notifications`: the draft-ready notices, with recipient email addresses.
- F5 Storage `report-pdfs`: the pack's PDF, which the print route renders from every snapshot
  (`report_snapshot_by_token` has no partner filter), so it carries the hidden blocks.
- F6 (B's admin, with a project share): `create_report` accepts a custom scope mixing the partner's
  own project with the shared one (`can_view_entity` is true through the share), `set_report_inclusion`
  pins it, and `publish_report` (SECURITY DEFINER) works out deep-dive blocks for it as the owner: the
  partner's own published pack then holds the sharer's live health (`overall_status`,
  `health_by_dimension`) and its name and code (`__meta`). RB-15 says partners never get live data.
  (`create_report` takes the smaller organisation id as the report's, so the probe runs from
  whichever fixture organisation sorts first; production had 0 `entity_shares` rows on 16/11/2026, read-only check.)
**Fixes built and applied (16/11/2026), not merged:** migration `20261116170932_gl_10_partner_sharing_fixes`
(`docs/sql/gl-10-partner-sharing-fixes.sql`). F1 to F4: the `report_narratives`, `report_inclusions`,
`report_events` and `report_notifications` select policies add `not is_partner_viewer(report_id)` (the
rule `report_metric_snapshots` already had); F5: `report_pdfs_select` the same; all five by
`ALTER POLICY`. F6: a trigger on `reports` (`reports_06_scope_same_org`) refuses a scope entity or a
custom scope item from another organisation, on insert and on any change of the scope columns, which
covers `create_report`, a direct update of `scope_items` (allowed to report editors) and the scheduled
packs. `cross_tenant.sql` passes again (0 leaks), with a new case for the direct-update route. New
shares stay paused (`20261116143810`, applied) until sharing is switched back on. Applied by hand in
the SQL editor on 16/11/2026 and then recorded in the migration history as `20261116170932`; the
function, the five policies and the trigger on production are identical to the local build.

### GL-11 Account closure and organisation deletion [DB]

Design first.

```
Work package GL-11. There's no way to close an account or delete an organisation, which
UK GDPR erasure requests need. Write docs/design/account-closure.md, then stop:
- Organisation deletion (admin only, typed confirmation): the organisation becomes
  pending_deletion and read-only, the Stripe subscription is canceled (propose: at period
  end or immediately), admins are emailed, an export is offered, and after 30 days the data is
  purged. Admins can cancel within the 30 days.
- Personal account closure: refused while the user is the last admin of any organisation;
  otherwise memberships end, and the auth user is deleted through an edge function with
  the service role. Records they authored stay with the organisation; propose how their
  name is anonymised (audit log, owners, assignees).
- How the purge runs, given CLAUDE.md's rule on destructive statements (scheduled job vs a
  reviewed script I run), and how backups/PITR affect what "deleted" means for the privacy
  policy.
- Settings › Organisation and personal settings UI.
```

**Built (10/11/2026); waiting on section D and the first hand-run purge:** migration
`20261110170309_gl_11_account_closure` (`docs/sql/gl-11-account-closure.sql`, design
`docs/design/account-closure.md`, decisions D1–D7 at the top). Deleting an organisation:
`request_organisation_deletion` (admin, typed name) makes it read-only for 30 days
(`organisation_deletions`, members read only the dates); any admin can cancel. The edge function
`organisation-deletion` sets a live Stripe subscription to cancel at period end (only one it marked
is renewed again on cancel) and emails the admins. The daily job `vpmo-organisation-purge` (07:20 and
08:20 UTC, works at 08:xx London) calls `purge-organisations` through the Vault secret
`organisation_purge_url`: reminders 7 days and 1 day before, then, when due and the mode is `on`
(`private.organisation_purge_settings`, shipped `dry_run`) or by hand
(`select private.run_organisation_purges('<id>', true)`), it cancels the subscription now, removes the
Storage objects through the API and runs `purge_organisation` (catalog-generated deletes, refused
while objects remain, completeness check, ids-only `private.organisation_purge_log`). Protective
triggers step aside only for `private.in_purge()`, a row in `private.privileged_ops` keyed to the
transaction id and backend that only the purge writes. Closing an account: `close_my_account`
(typed email, sign-in within 10 minutes from the JWT's amr timestamp, else `auth.sessions.created_at`;
refused for the last admin) leaves a "Former member" tombstone profile, and `close-account` deletes
the auth user (retried daily). Settings › Organisation › Delete organisation, Settings › Account
settings › Close your account, and a "scheduled for deletion on <date>" banner for every member.
Tests (local): `organisation_purge.sql` (GL-10's filler: rows in all 144 organisation tables plus
Storage objects; B purged to zero, A's counts and checksums unchanged), `account_closure.sql` (75),
`cross_tenant.sql` (cases for the new RPCs), `read_only_mode.sql`; unit tests for the edge-function
decisions and the banner; e2e in `org-access.e2e.ts` (not run: e2e stays off production).
To finish: run section D; add the Vault secret `organisation_purge_url`
(`https://xvdlmtkzfmbcegkmampz.supabase.co/functions/v1/purge-organisations`); optionally set the
edge-function secret `OPS_ALERT_EMAIL`. Tick GL-11 after the first purge has been run by hand.

**GL-11 follow-up (11/11/2026):** migration `20261111090600_gl_11_deletion_message`
(`docs/sql/gl-11-deletion-message.sql`): a write refused while a deletion is pending now says "This
organisation is scheduled for deletion on <date>, so it is read-only. An admin can cancel the deletion
in Settings › Organisation." (same errcode and hint `org_read_only`; `services/service-error.ts` shows
the database's sentence for this case). The three GL-11 edge functions were fetched and byte-compared
with the repo: `close-account` and `organisation-deletion` matched; `purge-organisations` carried an
older header comment in `_shared/service-role.ts` (code identical) and was redeployed (version 2), now
identical. GL-10's fixture gets a hand-written `divergence_justifications` row: its insert trigger
needs a divergent project, and the generic filler found one only by ctid order, which earlier
rolled-back suites change, so `organisation_purge.sql` failed when run after the other suites.
`requireWritable` in `_shared/http.ts` (edge functions) still says trial / subscription for any
read-only organisation.

### GL-11b Full organisation export

After GL-11's SQL; before its deletion UI goes live (the deletion dialog offers it).

**Does Settings › Data (1.1) already cover a full export? No.** What exists today: Export
portfolio (CSV): non-archived projects only, with programme, portfolio, phase, tier, state,
health, budget, forecast and dates; Export settings (JSON, admins, without member emails, the
audit log or the logo); and CSV buttons on the Projects list, the Lessons register and chart
cards. Missing: archived projects, programmes and portfolios as records; tasks, milestones,
RAID (risks, issues, assumptions, dependencies, change requests), decisions and their history,
benefits and measurements, financials (cost lines, values, baselines, periods), business cases,
status reports, report-builder reports and published snapshots, committee packs, forums,
meetings and actions, resources and assignments, roadmaps, lessons' links, documents and
attachments (Storage files), members and invites, and the audit log.

```
Work package GL-11b. Read docs/design/account-closure.md §2.5. Add an edge function
export-organisation (org admin; works while read-only and while deletion is pending) that reads
every organisation table as the service role, filtered by organisation_id (generate the list
from the catalog, as private.purge_organisation does), and writes one JSON file per table plus a
manifest (table, row count, schema version, Storage object paths) into a zip in a new private
bucket exports/<org>/<timestamp>.zip, returning a 24-hour signed URL; zips are removed after 7
days. Member emails are included (the organisation is the controller); auth data isn't.
Settings › Data gets "Export all data (zip)". Files in Storage are listed, not zipped, in v1.
Plan first; SQL for the bucket and its policies, then stop.
```

**Built (11/11/2026); applied 12/11/2026, waiting on the Vault secret:** migration `20261112093456_gl_11b_organisation_export`
(`docs/sql/gl-11b-organisation-export.sql`), tested on the local Postgres only. Private bucket
`exports` (zips only, 500 MB; no storage policy names it, so only the service role reads or writes).
`private.organisation_export_tables()` lists every public table with `organisation_id` from the
catalog, plus `organisations` (the row itself) and `profiles` (current members, with emails),
ordered by primary key, leaving out `token_hash` columns; private job tables, webhook logs and auth
aren't exported. Service-role RPCs `organisation_export_plan(org)` (tables, row counts, schema
version) and `organisation_export_rows(org, table, offset, limit ≤ 5,000)`;
`start_organisation_export(org)` (authenticated: org admins only, works while read-only or pending
deletion, one export every 2 minutes, audited as action `update` on `organisations` with
`detail.event = 'organisation.exported'`, so the audit check constraint isn't touched). Edge function `export-organisation`: starts as the caller, then pages
every table into `tables/<table>.json` (streamed into the zip with fflate), lists Storage objects
in `manifest.json` (not zipped), uploads `exports/<org>/<timestamp>.zip` and returns a 24-hour
signed URL; it removes that organisation's zips older than 7 days as it goes, and `{mode:
"cleanup"}` (service role; daily job `vpmo-export-cleanup` at 03:40 UTC through the Vault secret
`organisation_export_url`) removes everyone's. The purge already walks every bucket, so exports are
purged with the organisation. Settings › Data: "Export all data (zip)" (admins); the deletion dialog
points to it. Tests: `supabase/tests/organisation_export.sql` (29 checks), `cross_tenant.sql` (case
for the new RPC), `_shared/organisation-export.test.ts`; the function typechecks with `deno check`.
Applied 12/11/2026 (merged to main before it was applied, so the live button failed until then).
The first draft dropped and re-added `audit_log_action_check`; it was edited in place before
applying to reuse `update`, as GL-11 does. Production recorded version `20261112093456` and the
repo file was renamed to match. `export-organisation` was already deployed (version 2, verify_jwt
on) with the merge, with code identical to the repo. Read-only checks on production: 143 tables
exported, the `exports` bucket private with no storage policy naming it, the RPCs closed to
`anon` (plan and rows to `authenticated` too), an unauthenticated start refused (42501), no
`token_hash` in any organisation's invite rows, the function answering 401 without a token, the
cron job `vpmo-export-cleanup` at 03:40 UTC. Regenerated types matched the committed file (the RPCs
were already typed). To finish: add the Vault secret `organisation_export_url` (line in
`docs/sql/gl-11b-organisation-export.sql`), then try "Export all data (zip)" as an admin.

### GL-12 Bugs: board date sort and selection hint

No database change.

```
Work package GL-12.
1. Board date sort (build plan 1.7): BoardWorkspace compares cell values as text, so date
   columns (DD/MM/YYYY) sort by day of the month. Sort date columns (type "date", and
   start / finish) by calendar date using lib/calendar.ts toIsoDay, blanks and "—" last in
   both directions. Unit-test the comparator; e2e that a board sorted by date is in order.
   Tick 1.7 in docs/build-plan.md.
2. Report builder Selection panel: the "Rules changed: refresh" hint only appears when the
   set of matching projects changes, not when only a reason's threshold changes. Show it
   whenever the rules differ from those the current selection was computed with. Unit-test.
```

**Done (11/11/2026), not merged:** no database change. Board Sort (`lib/board-sort.ts`): columns of
type `date` or `timeline` (by start, else finish) and the `start` / `finish` keys compare by calendar
date through `toIsoDay`; blanks, "—" and unreadable dates go last in both directions; text and
numbers keep the numeric en-GB collation. Sort gained an Asc / Desc toggle; descending is stored
as `-key` in the view's `sortKey`, so saved views keep working with no schema change. Selection
panel (`engine/selectionStale.ts`): stale when the effective rules (enabled rules' metric, op,
threshold after forum tolerances, severity; mode, cap, order) differ from those in force when the
saved selection was last fetched, or when the saved rule rows differ from the preview in projects
or reasons (rule, op, threshold), which also catches a saved-but-unrefreshed threshold after a
reload. Not caught after a reload: a changed rule that matches no project (the database doesn't
store the rules a selection was computed with). e2e `e2e/board-sort.e2e.ts` (not run: e2e stays
off production).

### GL-13 Real notifications [DB]

```
Work package GL-13 = build plan work package 4.1 (read its prompt in docs/build-plan.md).
Also: re-enable the Email switch and digest setting hidden in GL-3 once they work; Teams
stays hidden until Planner sync. Move the read state out of localStorage into the table.
SQL first, then stop. Tick 4.1 when done.
```

**Built (12/11/2026); applied and deployed 15/11/2026, not merged:** migration `20261115152409_gl_13_notifications`
(`docs/sql/gl-13-notifications.sql`), tested on the local Postgres only. `public.notifications` (one
row per recipient, kind, entity and due date; RLS: own rows; no direct writes; no read-only trigger,
like `user_favourites`, listed in AGENTS.md and `read_only_mode.sql`). Kinds: `task_overdue`,
`decision_due` (pending, needed within 3 days or overdue), `measurement_overdue`,
`dependency_off_track` (stored health red), `pack_drafted` (in-app only; report-notify emails it)
from the daily `private.generate_notifications(org)`, which also marks rows resolved when they no
longer apply and skips read-only organisations; `task_issued` and `decision_recorded` from triggers
on `work_item_offers` and `decisions` (never failing the user's write). Organisation settings decide
what is sent (`notifications.events`, `channels.email`, default digest); each person narrows it in
`profiles.preferences -> 'notifications'` (digest immediate / daily / weekly / off, per-kind in-app and
email) through `set_my_notification_preferences`. Email: `send-notification-email` (Resend through
`_shared/email.ts`, not deployed) called by the job `vpmo-notifications` every 15 minutes (generates
once a day from 07:00 London, "as they happen" each run, the digest once a day from 07:30) through the
Vault secret `notification_email_url`; one-click unsubscribe (`/notifications/unsubscribe?token=`,
sha256 tokens in a private table, 90 days). Closing an account removes the person's notifications
and tokens. Front end: the bell and `/home/notifications` read the table (read state on the row; the
old localStorage list is cleared), Settings › Notifications shows In-app, Email, the default digest
and only the events that are raised (Teams stays hidden), Settings › Account › Your notifications.
Tests: `supabase/tests/notifications.sql` (64 checks), `cross_tenant.sql` (cases for the new RPCs,
`unsubscribe_notification_emails` on the anon list), `read_only_mode.sql`, `organisation_purge.sql`,
`account_closure.sql`; unit tests for the email module, the feed and the settings helpers.
**Before applying (15/11/2026):** read-only organisations keep getting in-app notifications but
no email; empty digests can't be produced; addresses Resend last reported as bounced or suppressed
are skipped (same rule as `send-billing-notice`, `private.email_bounced`), and every skipped row
records why in `notifications.email_skip_reason`; emails carry `List-Unsubscribe` and
`List-Unsubscribe-Post: List-Unsubscribe=One-Click`, and `/notifications/unsubscribe` takes the
one-click POST through a TanStack Start server handler (the page itself now asks for a click, so
link scanners can't unsubscribe anyone). Applied to production (recorded `20261115152409`; all 18
functions md5-identical to the local build), types regenerated (match apart from existing line
wrapping), `send-notification-email` deployed (version 1, verify_jwt on; 401 without a token, 403
for the anon key). To finish: add the Vault secret `notification_email_url` (line in the SQL file).

### GL-14 One pack system: retire Committee packs

Plan first.

```
Work package GL-14. Governance › Committee packs (committee_packs, components/committee-pack*,
use-committee-packs, the 1.2 PDF export) overlaps with the report builder's Boards packs.
Inventory what Committee packs does that the report builder doesn't, and what data exists on
production (counts only, read-only). Propose: close any feature gap in the report builder,
keep existing committee packs readable as an archive (never deleted), redirect
/governance/committee-packs to /governance/reports, and remove it from navigation, the
command palette and Home. Stop for my review before building.
```

**Plan written (11/11/2026), not built:** `docs/design/retire-committee-packs.md`. Production has
0 committee packs (3 collections, 3 reports, none published). Gaps to close in the report builder
first: a `collection` scope, programme coverage and benefits-value blocks, cover text, a "Funding
committee" template, and progress-chart meeting markers from published reports; then redirect,
remove the nav entry and move `showLogo`. **Decided 12/11/2026:** D-a a real `collection` scope; D-b
show pot vs requested; D-c a new `benefits_value` block; D-d `showLogo` client-side as proposed; no
read-only archive (production has 0 committee packs): `/governance/committee-packs` redirects to
`/governance/reports` and leaves navigation.
**Phase A applied (12/11/2026), not merged:** migration
`20261112115133_gl_14a_report_builder_gaps` (`docs/sql/gl-14a-report-builder-gaps.sql`, section 0
run by hand first); details in `docs/design/retire-committee-packs.md` §7. Phase B (redirect, navigation,
collection page, Settings, copy, `showLogo`) is a later package.
**Phase B built (12/11/2026), not merged:** front end only; details in
`docs/design/retire-committee-packs.md` §8. `/governance/committee-packs` redirects to
`/governance/reports` (keeping `?collection=` as a filter), "Funding packs" left navigation, the
collection page starts a collection-scoped report from the "Funding committee" template and lists
the collection's published reports, Settings › Templates has a "Board and committee packs" logo
switch (`templates.reports.showLogo`, falling back to the old key), and the product and pricing
copy say "board and committee packs". Phase C (deleting the draft-building code) stays optional.
**Phase C built (16/11/2026); section A applied 16/11/2026, not merged:** migration
`20261116142252_gl_14c_retire_committee_packs` (`docs/sql/gl-14c-retire-committee-packs.sql`; the table
drop is its section D, by hand). Old pack code removed; chart markers read only report-builder packs.
Details in `docs/design/retire-committee-packs.md` §9. Section A applied to production 16/11/2026
(recorded `20261116142252`; both overview functions md5-identical to the local build; no function
reads `committee_packs` any more; still 0 rows). Section D (the drop) is for Chris to run after the
merge.

### GL-15 Report approver reminders

```
Work package GL-15. Approvers aren't reminded about pending approval_steps (deferred item
RB-34). Using the existing report-notify cron and supabase/functions/_shared/report-notify.ts:
remind each approver of a pending step once a day, starting one working day after it was
assigned and stopping when it's decided or the report is withdrawn. Idempotent per step
per day (propose a small table or column if needed; SQL first, then stop if so). Skip
read-only organisations. Unit-test the selection logic.
```

**Done (12/11/2026), applied, not merged:** migration `20261112112636_gl_15_approval_reminders`
(`docs/sql/gl-15-approval-reminders.sql`), approved and applied to production after testing on the local Postgres. A report's approval is
its `in_review` status, not `approval_steps` (project gate steps name a role, not a person, and have
no assigned time), so the reminder goes to whoever `can_approve_report` allows: the forum's chair(s)
when approval is required and the forum has a chair, else the report's PMO / admins
(`private.report_approver_recipients`). `report_approval_reminders` holds one row per (report,
`submitted_at`, day), unique; `private.queue_approval_reminders` (run by the existing
`private.trigger_report_notify`, every 15 minutes) queues one from 08:00 local time on each weekday
from the first weekday after submission, skips read-only organisations, and marks unsent rows
skipped when the report leaves review (`decided`), the organisation turns read-only, or the next
day's row supersedes it. Weekdays only; holiday calendars aren't used (they belong to resources).
`report-notify` sends them after the draft-ready notices (`sendApprovalReminders`, key
`report-<id>-approval/<day>/<n>`) and marks them through the service-role RPCs
`pending_approval_reminders` / `mark_approval_reminder_sent`. Only the report's PMO / admins can read the
table. Tests: `supabase/tests/approval_reminders.sql` (34 checks), `_shared/report-notify.test.ts`.
Applied 12/11/2026, then `report-notify` deployed as version 5 (repo files; the shared modules it
doesn't change are as before; its header comment still names the pre-rename version 20261112120000).
Read-only checks on production: migration recorded as `20261112112636`, RLS and both triggers on the
table, `pending_approval_reminders` / `mark_approval_reminder_sent` closed to `anon` and
`authenticated` and open to `service_role`, `queue_approval_reminders` closed to `authenticated`, no
direct insert, `trigger_report_notify` queues reminders, `vpmo-report-notify` succeeded on its 11:30
UTC run with the new function, `report-notify` answers 401 without a token, and the recipient rule
returns the PMO / admins for production's one forum report (approval required, no chair). No report is in review on production, so no reminder has been queued or sent yet.

### GL-16 Large packs overflow to Storage [DB]

Design first.

```
Work package GL-16. publish_report refuses packs with more than 2 MB of snapshot data
(RB-29). Propose storing large snapshot payloads in a private Storage bucket, with the path
and a content hash on report_snapshots, keeping snapshots immutable (the existing trigger)
and verifiable. Cover how the viewer, print route, PPTX export and report_snapshot_by_token
(anon, print tokens) read an overflowed snapshot (signed URL via an edge function?), and how
RLS on the bucket matches report visibility. SQL and design first, then stop.
```

**Design written (11/11/2026), not built:** `docs/design/pack-overflow-storage.md`. Recommends
per-block overflow: blocks over 256 KB are published with a SHA-256 and their payload staged in
`private.report_snapshot_staging`, then `report-publish` moves them to the private bucket
`report-snapshots/<org>/<report>/<snapshot>.json` and records the pointer in an insert-only
`report_snapshot_objects` (the snapshot row never changes). The viewer downloads through a bucket
policy that mirrors `report_snapshots_select` and checks the hash; the print route gets 60-second
signed URLs from a token-checked edge function; PPTX needs no change. SQL sketch and decisions in
the doc. **Approved 12/11/2026, build deferred until a pack needs it:** option C, the proposed
thresholds (256 KB per block, 2 MB inline, 50 MB per pack), overflowed payloads included in the
GL-11b export zip, retries on `vpmo-report-notify`'s 15-minute schedule.

**Built (16/11/2026); applied and deployed 16/11/2026, not merged:** migration `20261116142802_gl_16_pack_overflow`
(`docs/sql/gl-16-pack-overflow.sql`), edge functions `report-publish`, `report-notify`,
`export-organisation` (changed) and `report-snapshot-payload` (new); details in
`docs/design/pack-overflow-storage.md` §6. Applied to production 16/11/2026 (recorded
`20261116142802`; `publish_report` and `report_overflow_by_token` md5-identical to the local build;
bucket private, JSON only, 50 MB; the service RPCs closed to `authenticated` and `anon`). Deployed:
`report-snapshot-payload` version 1 (verify_jwt off), `report-publish` 6, `report-notify` 8,
`export-organisation` 5 (all from the repo files). Smoke tests: `report-snapshot-payload` answers 400
to a malformed body, `{"payloads": []}` to a wrong token and 405 to GET; the other three answer 401
without a token, and with the anon key their own checks refuse (Sign in again / Service role only /
Sign in first). `cross_tenant.sql` also covers the print-token path: B's token, a wrong, empty or
missing token, and B's own report and token asking for A's snapshot all return nothing; signed-in
users and anon can't call `report_overflow_by_token`.

### GL-17 Multi-tenant health refresh measurement

After GL-10. Supabase branch, or the local Postgres until we're on Pro.

```
Work package GL-17 = build plan work package 6.1 (read its prompt and the Phase 6 notes in
docs/build-plan.md, and docs/perf.md). Measure with 1, 2 and 5 tenants on a Supabase branch, or the local Postgres until we're on Pro,
recommend with numbers, and stop for my decision before any change. Tick 6.1 when decided.
```

**Done (12/11/2026):** measured on the local Postgres, 1 / 2 / 5 tenants of 500 projects
(`docs/perf.md` § Multi-tenant health refresh, `scripts/perf-multi-tenant/`). One organisation's
refresh 3.9 s → 12.8 s → 62 s; nightly refresh-and-check 7.8 s → 48 s → 711 s; signed-in reads
flat. Option C (refresh under RLS as an organisation admin) measured 4.4 s at 5 tenants; option B
(no `MATERIALIZED`) 80 s. **Decided 12/11/2026: option C**, built as GL-17b.

### GL-17b Health refresh per organisation under RLS [DB]

After GL-17. **Before a second organisation with 150+ projects goes live.**

```
Work package GL-17b. Build option C from GL-17 (docs/perf.md § Multi-tenant health refresh):
- private.refresh_health_current(org) computes the three live_* reads under RLS as that
  organisation: set role authenticated with the claims of one of its admins for the reads, then
  writes the *_health_current rows as now. No session setting or GUC that bypasses a guard
  (CLAUDE.md); an organisation with no admin left is skipped and logged.
- private.health_current_mismatches(org) (the nightly check) runs the same way, so
  full_health_refresh_and_check costs about N × one organisation, not N².
- private.capture_health_snapshots per organisation: read the stored *_health_current rows
  (refreshed minutes before), or run per organisation under RLS the same way; say which.
- Parity before switching: health_current_mismatches compared with today's owner (no RLS)
  result for every organisation, zero differences, on the local Postgres with the 5-tenant perf
  data and on production (read-only comparison) before the switch.
- Re-measure with scripts/perf-multi-tenant/run.sh (1, 2 and 5 tenants) and update docs/perf.md.
SQL first, then stop.
```

**Built (16/11/2026); applied 16/11/2026, not merged:** migration `20261116142515_gl_17b_health_refresh_rls`
(`docs/sql/gl-17b-health-refresh-rls.sql`). Readers owned by `authenticated` read each organisation's
live health under RLS with one of its admins' claims (`SET ROLE` is refused inside SECURITY DEFINER
functions); `refresh_health_current`, `health_current_mismatches` and `capture_health_snapshots` use
them; an organisation with no admin is skipped and logged in `private.health_refresh_skips`. Parity 0
differences for every tenant at 5 tenants and on production (read-only). Nightly refresh-and-check at
5 tenants 39 s (was 711 s); one organisation's refresh flat at about 4 s. Figures in `docs/perf.md`.
Applied to production 16/11/2026 (recorded `20261116142515`). The migration grants CREATE on
`private` to `authenticated` only while it changes the readers' owner, then revokes it: on the hosted
project `postgres` isn't a superuser, so the owner change needs it (proved on a non-superuser role
locally first). Checks on production straight after: `health_current_mismatches` 0 for all 4
organisations (University's 38 stored rows, written by the old owner code, match the RLS reads),
`private.health_refresh_skips` empty, readers owned by `authenticated` and closed to `anon`,
`authenticated` without CREATE on `private`, function definitions md5-identical to the local build,
`vpmo-health-refresh-queue` succeeding.

### GL-18 Smaller main bundle

No database change.

```
Work package GL-18. The main client chunk is 669 kB minified and Vite warns about chunk
size (recharts' generateCategoricalChart 365 kB, export-pptx 383 kB). Measure what's in the
main chunk (sourcemap explorer or rollup visualizer as a dev dependency), then: route-level
code splitting through TanStack Router (autoCodeSplitting if the Lovable config allows it),
lazy-load charts, PPTX export, the report builder and the dependency map. Report before and
after sizes and first-load time on the public homepage and /portfolio. Don't change behaviour.
```

**Done (11/11/2026), not merged:** no database change. Measured with Vite manifests and
source-map-explorer (one-off, not added as dependencies). Route-level splitting was already on (TanStack
Start splits every route); PPTX export was already loaded on demand; the report builder and the
dependency map are only in their own routes. What was large: the entry chunk held the signed-in app
(gate, shell, notifications and the services behind them) for every page, public ones included, and
recharts (about 360 kB) came with every board (the board's Chart view) and the portfolio overview
(the milestone delivery profile). Changes: the root route loads `components/signed-in-shell.tsx`
(AuthGate, AppShell, Issue task sheet) lazily for signed-in pages, after mount (SSR shows the same
"Loading your workspace…" splash as before, so hydration matches); `isPublicPath` and `Splash` moved
to `lib/public-paths.ts` and `components/auth/splash.tsx` (still re-exported from `auth-gate`); the
board Chart view is `components/board-chart-view.tsx`, loaded when a board switches to Chart;
`CumulativeArea` draws through `components/charts/cumulative-area.tsx`, loaded on demand behind a
placeholder of the same height. Vite no longer warns about chunk size.

| JS on first load (production build) | Before | After |
|---|---|---|
| Main entry chunk | 679 kB | 478 kB |
| Public homepage `/` | 1,106 kB (333 kB gzip), 26 files | 787 kB (234 kB gzip), 18 files |
| `/portfolio` until first render | 1,803 kB (537 kB gzip), 68 files | 1,395 kB (444 kB gzip), 118 files |
| `/portfolio` including the deferred chart | same | 1,796 kB (554 kB gzip), 124 files |
| Any board page (e.g. `/portfolio/projects`) | + recharts (about 360 kB) | no recharts until Chart is chosen |

Homepage load, median of 5 (local Node build, external requests blocked, no compression): unthrottled
load event 156 → 117 ms; Slow 4G (1.6 Mbps, 150 ms RTT) with 4× CPU throttling, first contentful
paint 3,548 → 3,024 ms and load 6,975 → 5,338 ms. `/portfolio` needs a signed-in session, so it was
measured by bundle only: about 93 kB gzip less before first render (about 0.5 s at 1.6 Mbps); the
chart then loads behind its placeholder, and its total bytes are about the same as before (slightly
more chunk overhead).

### GL-19 Finish clean-up 0.2

No database change.

```
Work package GL-19. Package 0.2 in docs/build-plan.md is unticked; read its prompt and its
"Notes from 0.2". Do whatever is still outstanding (stale prototype comments in
portfolio.projects.$projectCode.tsx, portfolio.programmes.$programmeId.tsx and lib/today.ts,
mock values in data/integrations.ts, the notifications popover), run eslint over all of src
(not just changed files) with 0 errors, and tick 0.2.
```

**Done (11/11/2026), not merged:** most of 0.2 had already landed: `notifications-popover.tsx`,
`services/pmo.ts` and the `src/data` mock modules are gone (fixtures live in `scripts/fixtures/`),
`data/integrations.ts` holds only types and the static permission list, and the "Stage 4c / still
prototype data" comments are gone from both detail routes and `lib/today.ts`. Removed the last
stale comments (programme route "prototype id": the lookup is by id only; `lib/format.ts` "mock
data layer"), and moved two misplaced `eslint-disable-next-line` directives in
`portfolio.index.tsx` onto the dependency arrays they were meant for (two warnings gone).
`npx eslint src` and `npx eslint .`: 0 errors, 100 warnings (mostly react-refresh and
exhaustive-deps). Remaining "prototype" wording is in the adapter layers GL-21 removes.

### GL-20 Split the oversized components (one per session)

No database change. No behaviour change: the full e2e suite must pass before and after.

```
Work package GL-20<a|b|c|d>. Split <component> into smaller files by responsibility (data
hooks, toolbar, views, dialogs, pure helpers), with pure helpers unit-tested. Scoped moves
only; no behaviour or styling change.
  a: components/board-workspace.tsx (~2,000 lines)
  b: components/settings/settings-sections.tsx (~1,900 lines): one file per section
  c: components/delivery-workspace.tsx (~1,700 lines): move the dormant sprint code to its
     own module for Phase 3
  d: components/task-workspace.tsx (~1,600 lines)
```

**Done (17/11/2026), merged:** no database change. Each big component keeps its main component
and its old exports; the rest moved verbatim, and pure helpers have unit tests.
- **GL-20a** (#124): `board-workspace.tsx` 2,018 → 649 lines; types, helpers, cells, the four views,
  item panels, the view and column menus and the automations panel are in `components/board/`.
- **GL-20b** (#125): `settings-sections.tsx` is now a re-export of 13 section files in
  `components/settings/`; the pure logic is in `settings-logic.ts`.
- **GL-20c** (#126): `delivery-workspace.tsx` 1,735 → 31 lines; the dormant sprint UI is in
  `components/sprint-delivery/` for Phase 3, so recharts and the sprints store are no longer
  loaded with the project page.
- **GL-20d** (#127): `task-workspace.tsx` 1,615 → 571 lines; helpers, row parts, grid and timeline
  views and the task panel are in `components/tasks/`.

### GL-21 Remove the prototype-shape adapters (one domain per session)

No database change expected. No behaviour change.

```
Work package GL-21<a|b|c>. Services still convert database records into the prototype's
shapes before the screens use them (e.g. project-raid.tsx "RaidWorkspace renders the
prototype Risk/Issue shapes; these adapt the database records"). For <domain>, make the
screens use the generated database types (or thin view models built directly from them)
and delete the adapter layer. List every screen touched; e2e for that domain must pass.
  a: RAID (risks, issues, assumptions, decisions, dependencies)
  b: Benefits (services/benefits.ts)
  c: Resources (services/resources.ts)
```

**Done (17/11/2026), merged:** no database change. Nothing in `src` uses the prototype record
interfaces any more; they stay in `data/types.ts` for `scripts/fixtures`. Display labels and
DD/MM/YYYY dates are unchanged.
- **GL-21a** (#128): `toRisk` / `toIssue` deleted; `risksToRows` / `issuesToRows` build the rows from
  `RiskItem` / `IssueItem`; the decision, assumption and dependency view models declare their own fields.
- **GL-21b** (#129): `BenefitView`, `MeasureView` and `MeasurementView` declare their own fields (type-only).
- **GL-21c** (#130): `PersonView`, `GenericView`, `AssignmentView` and `TeamMemberView` declare their
  own fields (type-only).

### GL-22 Collection management [DB]

```
New package GL-22: collection management. Collections (services/collections.ts,
routes/portfolio.collections*) can only be viewed; there's no way to create, edit or delete one,
add existing projects, or set pot and award amounts. Build: New collection (name, type,
workspace, pot for funding streams); on the collection page Edit, Add projects (searchable picker
of the workspace's projects), Remove project and an editable award per project for funding
streams; the project's collections on the project page; delete, or archive when the collection
has published reports. PMO and admin only; respect read-only mode and sample data.
```

**Built (17/11/2026); applied 17/11/2026, not merged:** migration `20261117154953_gl_22_collections`
(`docs/sql/gl-22-collections.sql`). `collections.archived_at` / `archived_by` (set by trigger). An
archived collection is read-only until restored: renaming it, or adding, removing or changing its
projects, is refused (hint `collection_archived`). Deleting a collection that any report (any
status) or forum is scoped to is refused (hint `collection_in_use`; SECURITY DEFINER, so it counts
reports the person can't see; the purge steps aside); links cascade from a deleted collection or
project. Pot and award amounts can't be negative and a name can't be blank. Decided: delete is
refused for drafts and forums too, since `scope_entity_id` has no foreign key; a forum scoped to an
archived collection with `auto_create_packs` keeps drafting packs (follow-up, not changed here).
Front end: Portfolio › Collections has New collection (PMO / admin in an active workspace; asks for
the workspace when there is more than one) and Show archived; the collection page has Manage
projects (search the workspace's non-archived projects, with state and the Sample chip; remove;
awards for funding streams, saved on blur), Edit (name, type, pot), and ⋯ Archive / Restore /
Delete (typed name; with published reports, or when the database says it's in use, it offers
Archive instead); archived collections show a banner and no "New report". The project header lists
the project's collections, with a Manage popover for PMO / admin in its workspace. Everything is
disabled with the read-only tooltip when the organisation is read-only. Types are the
organisation's list (Settings › Lists); "Collection types" on Portfolio › Collections (organisation
PMO / admin, as `lookup_values` RLS allows) adds types and renames them (label only; duplicates,
hidden ones included, refused). A type's behaviour follows its stored value, not its label, so only
the built-in Funding stream has a pot and awards, and keeps them when renamed; new types behave like
Governance (a "has a pot" flag for any type would need a column). Hiding and reordering stay in
Settings › Lists, where a rename still makes a new type.
`collection_projects` is keyed by (collection, project) in `write.ts`. Tests:
`supabase/tests/collections.sql` (35 checks, local), `services/collections.test.ts`, e2e
`e2e/collections.e2e.ts` (not run: e2e stays off production).

---

## Sign-in and access security (GL-23 to GL-29)

Added 07/12/2026 after a review of what a customer's IT team will ask before allowing
"Sign in with Microsoft": what happens to leavers, and whether ORMO follows their identity
controls. Today a customer's Entra tenant is checked only when someone **joins**
(`organisation_join_domains`, kind `entra_tenant`). Nothing re-checks it, and Supabase links a
Microsoft identity and an email + password identity to the same user, so a leaver who ever set
an ORMO password keeps access until an admin removes them by hand.

What's already in place (audit 07/12/2026): removing a member takes effect at once, because every
RLS policy goes through the membership helpers and `workspace_members` cascades
(`remove_member`); the audit log is shown to PMO / admins in Settings › Data; account linking
needs Entra's `xms_edov` claim (`docs/auth-setup.md` a.5); the forms are ready for Turnstile.

Run in this order. GL-23 and GL-24 together are the minimum before selling to an organisation
that uses Entra: a leaver loses access within the session limit with no extra integration.

### GL-23 Require Microsoft sign-in per organisation [DB]

```
Work package GL-23. SQL proposal written: docs/sql/gl-23-require-microsoft-signin.sql (read its
header, including the decision about claims without session_id). Review it with me first.
After approval:
- Apply to the local Postgres, write supabase/tests/microsoft_signin.sql from the list in the
  SQL file's footer (generate the table list from pg_class as cross_tenant.sql does), add the
  two new public functions to cross_tenant.sql, run read_only_mode.sql, organisation_purge.sql,
  account_closure.sql and the GL-17b parity check. Measure signed-in reads (docs/perf.md).
- Then apply as a migration and regenerate types.
- Front end: Settings › Members & invitations, beside the Microsoft organisation (Entra
  tenant) list: "Require Microsoft sign-in" switch (admins), disabled with a reason when there
  is no tenant or the admin isn't on a Microsoft session; a confirmation that says members
  using a password will lose access until they sign in with Microsoft.
- services/service-error.ts: hint microsoft_signin_required → "This organisation requires
  Microsoft sign-in" with a Sign out and use Microsoft button.
- After sign-in, call my_microsoft_signin_blocks(); if it lists organisations, show
  "<Org> requires Microsoft sign-in" with Sign in with Microsoft, instead of sending the person
  to /signup/setup as if they had no organisation.
- The members list shows each person's sign-in method (needs GL-29's RPC; until then, omit).
- e2e: switch off by default; a password session to a requiring organisation shows the
  message (replace the RPC response as org-access.e2e.ts does).
Update docs/auth-setup.md (how a customer turns it on; the recovery line for Chris).
```

**Done (07/12/2026), both migrations applied 07/12/2026, merged (#161):** migration
`20261207160000_gl_23_require_microsoft_signin` (`docs/sql/gl-23-require-microsoft-signin.sql`, run by
Chris through `docs/sql/gl-23-run-in-sql-editor.sql`). Before applying, the 14 functions and the policy
it replaces were md5-identical on production to the repo; afterwards all 22 objects matched the local
build. Decided by running it: JWTs without `session_id` (GL-17b's admin claims) aren't user sessions
and skip the check. `supabase/tests/microsoft_signin.sql` (28 checks; every public table and view with
`organisation_id` is counted, so new tables are covered) then found that report visibility also grants
access by forum role and by report creator outside the membership helpers: a forum member or a
report's creator on a password session could still read the organisation's reports. Fixed in
`20261207170000_gl_23b_reports_and_cost` (`docs/sql/gl-23b-run-in-sql-editor.sql`, applied by Chris; all 13 functions md5-identical to the local build afterwards): `forum_role_of`,
`can_view_report` and `can_edit_report` apply the rule. The same migration made the check cheap: GL-23
called the SECURITY DEFINER `org_access_ok` for every membership row (never inlined), so
`my_workspace_ids` cost 0.14 ms a call instead of 0.02 ms even with the rule off; each helper and the
read-only trigger now test the setting inline first (0.023 ms off, about 0.24 ms on, local Postgres).
No organisation had the rule on in between. Tests (local): `microsoft_signin.sql` (28),
`cross_tenant.sql` (9,701; three new cases), `read_only_mode.sql`, `organisation_purge.sql`,
`account_closure.sql`, `collections.sql`, `notifications.sql`, `terms_acceptances.sql`,
`sample_data.sql`, `approval_reminders.sql` and `reports_phase1`–`5` pass (`reports_phase6` fails
locally as before: the shim has no `vpmo-report-notify` job). Types: the new columns and both RPCs
spliced from the local generator. Front end: Settings › Members & invitations › Require Microsoft
sign-in (admins; disabled until a Microsoft organisation is added; confirmation before switching on);
the database's own refusals (no tenant, not a Microsoft session) show as they come back.
`services/service-error.ts` kind `microsoft_signin_required` (hint `microsoft_signin_required`); a write
refused that way reloads memberships. `organisation-provider.tsx` also loads
`my_microsoft_signin_blocks()`; with no openable organisation and some blocked, `AuthGate` shows "Sign
in with Microsoft" (names the organisations, Microsoft button, sign out) instead of organisation setup,
and the remembered organisation isn't replaced while it's only blocked. The members list already showed
each person's sign-in methods. Tests: `service-error.test.ts` (3 new), e2e `e2e/microsoft-signin.e2e.ts`
(replaces the membership and blocks responses; not run: e2e stays off production). Not done: someone in
two organisations, one blocked, gets no notice about the blocked one while working in the other.

### GL-24 Session limits and expiry handling

Mostly dashboard settings (Supabase Pro). Small front-end change.

```
Work package GL-24. Supabase Auth session limits are being switched on (time-box 12 hours,
inactivity timeout 2 hours; Chris sets them in Authentication → Sessions). Make sure the app
handles an ended session well: any request that fails because the refresh token is no longer
valid signs the person out to /login?next=<current page> with "Your session has ended. Sign
in again." Never lose unsaved form text silently: where a form is open, keep its values in
memory and show the message over it. e2e with a mocked 401 on refresh. Document the settings
in docs/auth-setup.md.
Option (propose, don't build unless I say so): a per-organisation stricter limit
("sign in again after N hours"), enforced in private.org_access_ok by comparing the oauth amr
timestamp with now(). [DB]
```

**Done (07/12/2026), merged with GL-24 to GL-29:** migration
`20261207180000_gl_24_28_access_rules` (`supabase/migrations`), applied to production
07/12/2026 after the local tests; built without Supabase Pro, so it replaces Pro's session settings
rather than relying on them. Settings › Members & invitations › Session rules (admins): *sign in
again after N hours* (1–168, suggested 12) is enforced in the database: `private.org_access_problem`
(which `org_access_ok` now wraps) compares the session's start (`auth.sessions.created_at`) with now
and returns `session_expired`; *sign out after N minutes idle* (5–1440, suggested 60) is enforced in
the browser (`components/auth/session-guard.tsx`: activity shared across tabs, a one-minute warning,
then sign-out with the reason on `/login`). The membership helpers test a generated
`organisation_join_settings.access_rules` column inline, so organisations with no rule pay nothing
(0.023 ms a helper call, as after GL-23b). `my_access_blocks()` replaces `my_microsoft_signin_blocks()`
in the app and gives the reason; the blocked screen offers Microsoft, two-step or "Sign in again". A
write refused for an access reason reloads memberships. Not met: unsaved form text survives only
through the idle warning (the person can stay signed in); an expired session doesn't keep the form.
The idle limit isn't a server control.

### GL-25 SCIM provisioning from Entra [DB, edge function]

Design first. For larger customers (universities, NHS trusts).

```
Work package GL-25. Design SCIM 2.0 provisioning so a customer's Entra (Enterprise application
→ Provisioning, non-gallery app) creates, updates and deactivates ORMO members automatically.
Write docs/design/scim.md, then stop:
- Endpoint: an edge function scim (verify_jwt off) at /scim/v2/Users and /Groups, authenticated
  by a per-organisation bearer token (stored hashed, shown once, rotatable, Settings ›
  Members › Provisioning, admins).
- Matching: Entra's externalId = object id; tenant must be one of the organisation's Entra
  tenants. A provisioned person is linked to the auth user when they first sign in with
  Microsoft (tenant + object id), never by email alone.
- Create: an invite-like pending member with the role from a group mapping (e.g. Entra group →
  ORMO role; default viewer). Paid seats: refuse with a SCIM error when seats are full, or
  create as viewer (decide).
- active=false or DELETE: remove_member (same rules, last admin protected), release the seat,
  audit as 'member.deprovisioned'.
- Rate limits, idempotency, the read-only and pending-deletion states, and what Entra's
  "Test connection" needs.
- Tests: Microsoft's SCIM validator, plus SQL tests for the matching rules.
```

**Design written (07/12/2026), not built:** `docs/design/scim.md`. Decisions D1–D4 for Chris (seats
full → create as viewer; no admin by SCIM by default; provisioning switches on GL-23; no Groups in
v1). Needs an Entra test tenant to validate.

### GL-26 Removed members: immediate and visible

No database change expected; tests and front end.

```
Work package GL-26. Removing a member already stops their data access at once (RLS reads
organisation_members on every query; workspace_members cascade). Prove it and tidy the
experience:
- SQL test: a member reads rows in every RLS table, is removed, and in the same session reads
  none (generated table list, as cross_tenant.sql).
- Front end: when the current organisation disappears from the person's memberships, show
  "You no longer have access to <Org>" and move them to their next organisation, or the
  no-organisation page, instead of empty screens.
- Don't end their Supabase sessions: they may belong to other organisations.
```

**Done (07/12/2026), applied:** migration `20261207183000_gl_26_removed_members`.
`supabase/tests/removed_member.sql` (9 checks; generated table list): a member sees rows in 70
tables, is removed, then sees none in the same session. It found two leaks, now fixed: a report's
creator kept seeing (and editing) the report after removal (`can_view_report` / `can_edit_report`
now require membership on the creator branch), and ownership-only paths (`my_authored_request_ids`,
`my_incomplete_document_ids`, own dashboards, saved views and favourites updates or deletes) now
also require membership. Front end: when the remembered organisation disappears the app shows "You
no longer have access to <Org>" and moves to the next organisation or the no-organisation card.
Sessions aren't ended.

### GL-27 Identity hardening [DB]

```
Work package GL-27. Audit and fix:
- profiles.email is still updatable by its owner (found in the auth package, docs/auth-setup.md
  "RLS"). Revoke update (email) on public.profiles from authenticated (column grants), and check
  that accept_invite, find_joinable_organisations and every email comparison read
  auth.users.email (confirmed), never profiles.email.
- Microsoft identities: key any per-person Microsoft logic on tenant id + object id
  (identity_data custom_claims tid / oid), not the email claim. List where email is used.
- Confirm in the dashboard that "Allow manual linking" is off and record it.
- Personal Microsoft accounts: decide whether the app registration should allow them; if not,
  document switching the registration to work accounts only.
SQL first, then stop.
```

**Done (07/12/2026), applied:** migration `20261207181000_gl_27_identity`: `update` on
`public.profiles` is now granted to `authenticated` only for `display_name`, `avatar_path`,
`last_organisation_id` and `preferences`, so a member can't change `profiles.email`. This closed a
real path: `private.link_profile_to_resource` matches by `profiles.email`, so someone could set a
colleague's address and be linked to their resource on joining. `accept_invite` and
`find_joinable_organisations` already read `auth.users.email`; GL-23's tenant check reads the
identity's `tid`. Still for Chris: confirm "Allow manual linking" is off in the dashboard, and decide
whether the app registration accepts personal Microsoft accounts (`docs/auth-setup.md`).

### GL-28 Two-step verification for password accounts [DB]

```
Work package GL-28. Supabase Auth supports TOTP (authenticator app) factors.
- Settings › Account: set up, list and remove an authenticator app (supabase.auth.mfa enroll /
  challenge / verify / unenroll); recovery is "ask your admin" (admins can't see factors;
  Chris can remove one in the dashboard).
- Sign-in: after a password sign-in, if the person has a verified factor, ask for the code
  (aal2) before the app opens.
- Organisation setting "Require two-step verification for password sign-in" (admins), and
  always for admins: enforced in the database by private.org_access_ok — a password session
  (amr password) must have aal = 'aal2' in the JWT when the organisation requires it; Microsoft
  sessions are left to the customer's own MFA / Conditional Access. Same lock-out guards as
  GL-23 (the admin switching it on must already be aal2).
SQL first, then stop.
```

**Done (07/12/2026), applied:** in `20261207180000_gl_24_28_access_rules`. Settings › Account ›
Two-step verification (authenticator app; set up with a QR code, remove; half-finished factors are
cleared), and the sign-in screen asks for the code when the person has one. *Require two-step
verification for password sign-in* (admins, `set_two_step_required`) is enforced in the database: a
password session must be `aal2` (reason `two_step_required`); Microsoft sessions are left to the
customer's MFA. The admin switching it on must be on an `aal2` or Microsoft session. Decided with
Chris: optional per organisation, not always required for admins. Recovery: remove the person's
factor in the Supabase dashboard. Tests: `supabase/tests/access_rules.sql` (36), `cross_tenant.sql`.

### GL-29 Sign-in audit and member sign-in details [DB]

```
Work package GL-29.
- RPC org_member_sign_in_details(org) (admins): per member, sign-in methods
  (auth.identities providers), last sign-in, whether two-step verification is set up
  (auth.mfa_factors verified). No other auth data.
- RPC org_sign_in_events(org, from, to) (admins): sign-in, sign-out, password change and
  failed sign-in events for current members from auth.audit_log_entries (actor id in the
  organisation's members), with IP address and time. Say how long Supabase keeps those entries
  and whether we need to copy them nightly into our own table to keep 12 months.
- Settings › Members: method badges (Microsoft / Password / both), last sign-in, two-step
  status, filter "password only" and "not signed in for 90 days".
- Settings › Data › Audit log: add the sign-in events, filters (person, event, date) and CSV
  export.
SQL first, then stop. cross_tenant.sql cases for both RPCs.
```

**Done (07/12/2026), applied:** migration `20261207182000_gl_29_sign_in_events`.
`auth.audit_log_entries` is empty on this project, so it can't be the source: triggers on
`auth.mfa_amr_claims` (sign-in method, two-step) and `auth.sessions` (session ended) write
`private.sign_in_events`, swallowing any error so a sign-in never fails; kept 13 months
(`vpmo-prune-sign-in-events`, 03:50 UTC). `org_member_security(org)` (admins: methods, last sign-in,
two-step on) and `org_sign_in_events(org, from, to)` (admins: events since each person joined, at most
5,000). Settings › Members: two-step badge and filters (password only, no two-step, not signed in for
90 days); Settings › Data › Sign-in history with person, event and date filters and CSV export. Not
recorded: failed sign-ins and password changes (not visible to the database). History starts
07/12/2026.

### Open demo (09/12/2026, outside the numbered plan) [DB]

**Done (09/12/2026), applied:** migration `20261209092555_demo_guest_access` (proposal and decisions in
`docs/sql/demo-guest-access.sql`; D1 guests idle 7 days are pruned, D2 guests see only themselves among
people and the demo's 5 real resource addresses became @example.com, D3 guests skip the Terms).
"View demo" works without an account: a signed-out visitor is signed in as a Supabase anonymous user
and joins the demo as a viewer. Triggers refuse a guest any membership but demo viewer, creating an
organisation, asking to join and accepting the Terms (hint `guest_account`); guests get no resource and
the profile name "Demo guest"; `vpmo-prune-demo-guests` (04:10 UTC) ends their memberships and personal
rows, closes the profile and deletes the auth user. Front end: `GuestDemoStart` on `/auth/demo`, the demo
banner and user menu send guests to `/signup` ("Create account", "Leave the demo", no Account settings),
`/login` and `/signup` end a guest session first, `/signup/setup` sends guests to `/signup`, `TermsGate`
skips guests. Tests: `supabase/tests/demo_guest.sql` (22 checks), `cross_tenant.sql`, `organisation_purge.sql`,
`read_only_mode.sql`, `removed_member.sql`, `microsoft_signin.sql`, `access_rules.sql`,
`account_closure.sql`, `terms_acceptances.sql`, `reports_phase1`–`5` (local). Also from 09/12: the sign-up
page's Microsoft button always continues to organisation setup (#164). **Chris:** turn on
Authentication → Sign In / Providers → "Allow anonymous sign-ins" (until then "View demo" shows an error
to signed-out visitors); Turnstile recommended before promoting the demo.

**Demo privacy follow-up (09/12/2026), applied:** migration `20261209133602_demo_people_privacy`
(`docs/sql/demo-people-names.sql`). `list_organisation_members` (definer, behind Settings › Members)
returned every member's name and email to guests; it now returns only the guest's own row, and
`project_tier_history` leaves out who changed a tier for guests. The demo's five real-person resources
are fictional (Alex Morgan, Jordan Ellis, Sam Taylor, Robin Hayes, Callum Ross). Settings shows guests
only the configuration sections (`DEMO_GUEST_SECTIONS`, #167). Checked on production: a guest lists 1
member, the demo admin 7. Tests: `demo_guest.sql` (25).

### Complimentary plan (09/12/2026, outside the numbered plan) [DB]

**Done (09/12/2026), applied:** migration `20261209103216_complimentary_plan`
(`docs/sql/complimentary-plan.sql`). Plan value `complimentary`: always writable, no trial end, no seat
cap (`seat_limit` returns 1,000,000, shown as unlimited), no billing notices, refused by
`create-checkout-session` (version 21) and `manage-subscription` (repo only; it already refuses
organisations without a subscription). `private.complimentary_sponsors` (SQL editor only) lists who
qualifies: email domain `dundee.ac.uk` (and subdomains, confirmed email only) and the University's Entra
tenant `ae323139-093a-4d2a-81a6-5d334bcd9019`. A new organisation created by a sponsored person starts
complimentary (`organisation_subscriptions_00_complimentary`); the University of Dundee organisation
(`12798a38-…`) was switched. To add a sponsor: `insert into private.complimentary_sponsors (kind, value,
note) values ('email_domain', 'example.ac.uk', '…');`. Tests: `supabase/tests/complimentary_plan.sql`
(14), `demo_guest`, `read_only_mode`, `billing_notices`, `access_rules`, `cross_tenant`,
`organisation_purge` (local).

---

## People and sharing (GL-30 and GL-31)

Added 10/12/2026 at Chris's request: name people who don't sign in to ORMO, and share a project with
people or another workspace in the same organisation. Cross-organisation sharing stays with
`entity_shares` (paused, GL-10) and isn't part of this.

### GL-30 People without an ORMO login [DB]

```
Work package GL-30. Project managers want to name who is doing what, including people who don't
have (or need) an ORMO login; they may become ORMO users later. resources.profile_id is already
optional, and joining already claims a login-less record with the same email. Build: managers and
above add and edit people without a login; one login-less person per email; joining never claims a
placeholder; PMO / admins link a person to a member who joined with another address; removing a
person deletes them or clears their personal details when records name them. Front end:
Resources › People (search, filters, Add person, Edit, Invite to ORMO, Link to a member,
Deactivate / Restore, Remove) and a "No ORMO login" chip on project teams.
```

**Done (10/12/2026), applied and merged:** applied to production by Chris on 10/12/2026 (recorded
`20261210100000`, checked 13/12/2026) and the PR merged to main. Migration
`20261210100000_gl_30_people_without_login` (`docs/sql/gl-30-people-without-login.sql`, decisions
D1–D6 at the top). Policies `resources_insert_unlinked` / `resources_update_unlinked` (organisation
manager and above, `profile_id` must stay null, not placeholders); trigger
`resources_10_unlinked_email` (normalises the address, hint `resource_email_invalid`, and refuses a
login-less person whose address another person in the organisation already uses, hint
`resource_email_taken`); `private.link_profile_to_resource` skips placeholders and prefers active
records; `private.resource_reference_count` (every non-cascading foreign key to `resources`, from the
catalog); `public.link_person_to_member(resource, profile)` (PMO / admin; removes the member's own
auto-created entry when nothing names it, else hint `member_resource_in_use`);
`public.remove_person(resource)` returns `deleted` or `anonymised` (manager and above, login-less
people only, hint `resource_linked` for members). Front end: `/resources/people`
(`components/people-directory.tsx`, `services/people.ts`, `hooks/use-people.ts`), "People" in the
Resources menu, `NoLoginBadge` (`components/no-login-badge.tsx`) on the project Resources tab;
"Invite to ORMO" opens the Settings invite dialog with the address filled in (admins; accepting
claims the record). Added people are bookable by default. Tests: `supabase/tests/people_without_login.sql`
(26 checks), `cross_tenant.sql` (two cases), `services/people.test.ts`. Types: the two functions
spliced from the local generator. Not done: merging two records that are both named on work (would
need every reference re-pointed); people without a login get no notifications.

### GL-31 Project sharing in the organisation [DB]

After GL-30 (stacked branch).

```
Work package GL-31. A project manager wants to share a project with someone in another workspace of
the same organisation (e.g. a departmental workspace and the corporate PMO), so they can follow it
or work on it. Build: share with a person or a whole workspace, View or Contribute; Contribute only
for paid roles, as a home contributor may (never the project record, deleting the project or its
main records, or re-sharing); who may share (home workspace
managers+, the project's manager); revoke and leave; a "Shared with you" chip on the project; and
"Shared with me" on the Projects page, kept out of the board and its totals.
```

**Done (10/12/2026), applied and merged:** applied to production by Chris on 10/12/2026 (recorded
`20261210110000`, checked 13/12/2026) and the PR merged to main. Migration `20261210110000_gl_31_project_sharing`
(`docs/sql/gl-31-project-sharing.sql`, decisions D1–D6 and cost at the top). `public.project_shares`
(project, then exactly one of `profile_id` / `target_workspace_id`, access `view` | `contribute`;
composite foreign keys to `organisation_members` and `workspaces` of the same organisation, both
cascading, so removing a member or deleting a workspace ends their shares; tenant guard, audit,
read-only trigger; select for home members, the person, and the target workspace's members; no
direct writes). `private.my_shared_project_ids(min_access)` (plpgsql, fast path when no share names
the caller or one of their workspaces; contribute needs a paid organisation role, contributor and
above in a target workspace, and an unarchived project and home workspace; obeys GL-23 / GL-24 access
rules). `my_editable_project_ids` and `can_edit_project` add the contribute shares, so the 42 project
tables that write through them, and RPCs such as `start_sprint`, accept contributors by share.
54 `<table>_select_shared` policies, plus `projects_select_shared` and `approval_steps_select_shared`;
`vpmo_objects_select_shared` on Storage opens a shared project's documents and task attachments.
RPCs: `share_project` (hints `share_self`, `share_has_access`, `share_needs_paid_role`,
`share_home_workspace`, `share_workspace_archived`, `not_a_member`, `not_a_workspace`),
`set_project_share_access`, `revoke_project_share` (sharer, or the person leaving their own share),
`project_sharing(project)` (access member / contribute / view, can_share, home workspace name, my
share, and the share list for home members), `project_share_targets(project)` (sharers only) and
`projects_shared_with_me(org)`. Front end: `components/project-sharing.tsx` (`ProjectShareButton`
in the project header with a count, `SharedWithYouBadge` in the title row with "Stop seeing this
project"), `components/shared-with-me.tsx` on Projects (shared-only projects removed from the board
and KPIs), `services/project-sharing.ts`, `hooks/use-project-sharing.ts`; the clinical safety tab and
the project impact assessment panel now also allow editing from the project's permissions. AGENTS.md
gains the rule for new project tables. Tests: `supabase/tests/project_sharing.sql` (54 checks; the
first run found and fixed a NULL comparison that let a grantee revoke a workspace share),
`cross_tenant.sql` (six cases, a hand fixture row in `lib/ct_fixture.sql`), `services/project-sharing.test.ts`.
Types: the table and six functions spliced from the local generator. Not shared in v1: business
cases, benefits and capability links, collections, roadmaps, efficiency schemes; a grantee sees "No
programme" (they can't read the home programme). Cross-project lists (My work, registers, milestones
board) include a shared project's items for its grantees.

### GL-32 Choose a team when asking to join [DB]

```
Work package GL-32. Someone whose email domain or Microsoft account lets them ask to join an
organisation can only ask to join the organisation; the admin picks the workspaces. Replace the
"Ask to join" box on /signup/setup with: "<Org> is already on ORMO PMO. How do you want to join?"
1. Join an existing team (pick a workspace), 2. Start a new team in <Org> (name it; on approval the
workspace is created and they manage it), 3. Set up a separate organisation (a smaller link, with a
warning that it is fully separate and can't share projects). An admin approves every request.
```

**Done (11/12/2026), applied and merged (#177):** migration `20261211110000_gl_32_join_team_choice`
(`docs/sql/gl-32-join-team-choice.sql`, decisions D1–D5 at the top). `organisation_join_requests`
gains `workspace_id` / `new_workspace_name` (at most one) and `created_workspace_id`, with composite
foreign keys to `workspaces` that clear only the workspace column on delete.
`joinable_workspaces(org)` lists active workspaces to people who may ask to join (the
`find_joinable_organisations` test); `request_to_join_team(org, message, workspace, new name)` has
2.1's checks plus the team (hints `workspace_choice`, `workspace_unavailable`,
`workspace_name_required`, `workspace_name_length`, `workspace_name_taken`; names are unique in any
case, archived workspaces included); `request_to_join` now calls it. `approve_join_request_new_workspace`
(admins) creates the workspace, adds the person with the chosen organisation role and makes them its
admin (its team admin), in one transaction; existing-workspace requests still use
`decide_join_request`. `claim_join_request_notification` adds the workspace names, and the admins'
email says which team (`notify-join-request` and `_shared/email-templates.ts`: **redeploy
`notify-join-request` after applying**). Front end: `components/auth/join-organisation.tsx` (choose
team, pending request with Check again / Withdraw, separate-organisation warning) on `/signup/setup`,
which polls every 30 s while a request waits; the wizard's Back returns to the join screen. Settings ›
Members › Requests to join shows the team asked for; the approve dialog starts with the requested
workspace ticked, or with "Create a new workspace and make them its admin" (name editable) and the
option to use existing workspaces instead. Tests: `supabase/tests/join_team_choice.sql` (43 checks),
`cross_tenant.sql` (four cases), `lib/team-name.test.ts`, `_shared/join-request-email.test.ts`.
Approval email (D6): after approving, the admin's app calls the new edge function
`notify-join-approved`, which claims the notification through `claim_join_approval_notification`
(service role; an admin of that organisation, within a day of the approval, once, recorded in
`organisation_join_requests.approval_notified_at`) and emails the person their role and teams
(`joinApprovedEmail`; bounced or suppressed addresses skipped). Best effort: a failed email doesn't
undo the approval. No email on decline. **Deploy `notify-join-approved` after applying** (verify_jwt on).
Team admins (D7): Settings › Members › "Let team admins add people" (`set_team_admins_add_people`,
`organisation_join_settings.team_admins_add_people`, off by default). When on, a workspace's admins
(workspace role admin, `private.my_team_admin_workspace_ids`) can, for their own workspaces only,
invite by email as viewer, contributor or manager and resend or revoke their own invitations
(`create_invites` / `resend_invite` / `revoke_invite`, through `private.assert_can_invite` /
`assert_can_manage_invite`), and see, approve (same limits) or decline requests that name their
workspace (`decide_join_request` through `assert_can_decide_join_request`; hints
`team_admin_workspace`, `team_admin_role`); they're emailed about those requests and can send the
approval email. New select policies: own invitations and their workspaces, requests naming a team
admin's workspace. Front end: `components/settings/team-admin-panel.tsx` on Settings › Workspaces
(Invite by email, requests to join the workspace, invitations you've sent), `InviteDialog`
`teamWorkspace` mode. Tests: `join_team_choice.sql` (79 checks), `cross_tenant.sql` (two more cases).
Applied to production 11/12/2026 by Chris through `docs/sql/gl-32-run-in-sql-editor.sql` (recorded
`20261211110000`; all 18 functions md5-identical to the local build). Deployed: `notify-join-request`
version 11 and `notify-join-approved` version 1, both verify_jwt off like `send-invite` (each checks the
caller itself with `signedIn`).

### GL-33 Shared email domains and Microsoft tenants [DB]

First package of `docs/nhs-signup-plan.md` (NHS sign-up, GL-33 to GL-36); its prompt is there.

**Done, merged (#199) and applied (26/12/2026):** migration `20261226190000_gl_33_shared_domains`, run by
Chris through `docs/sql/gl-33-run-in-sql-editor.sql`; all four functions on production md5-identical to
the local build and closed to `anon`. `private.shared_identity_domains` (SQL editor only) lists the
domains `nhs.net`, `nhs.scot`, `wales.nhs.uk` and `hscni.net` and their four Entra tenants, read from
Microsoft's published configuration. `add_join_domain` refuses a shared email domain (hint
`shared_domain`); it still accepts a shared tenant, because Require Microsoft sign-in (GL-23) needs one.
`find_joinable_organisations` ignores both, so `joinable_workspaces` and `request_to_join_team` do too.
Matching is exact: a trust's own domain works as before. `shared_join_domain_ids(org)` (admins) lets
Settings › Members mark shared entries and warn that leavers keep a shared Microsoft account. On
production no organisation had a shared entry, and both replaced functions were md5-identical to the
repo. Tests: `supabase/tests/shared_domains.sql`, `cross_tenant.sql` (one case), `services/join-settings.test.ts`.

### GL-34 NHS directory: claim and join [DB]

**Done, merged (#200) and applied (26/12/2026):** migration `20261226200000_gl_34_nhs_directory`, run by
Chris through `docs/sql/gl-34-run-in-sql-editor.sql`; all 11 functions and the directory's rows on production
md5-identical to the local build, the private tables and helpers closed. Prompt and decisions: `docs/nhs-signup-plan.md`. Private tables, read
only through functions: `private.nhs_directory` (284 organisations, `docs/nhs-directory.csv`),
`private.nhs_email_domains` (matched exactly or as a parent domain) and `private.nhs_claims` (one ORMO
organisation per NHS organisation; `unconfirmed` | `confirmed` | `released`; cascades when an organisation is
deleted). `nhs_directory_list()` gives any real account the names; who is on ORMO, and the person's own
request, only with a confirmed NHS address. `create_nhs_organisation(key, first_workspace, terms_version)`
does the whole setup in one transaction (April year, GBP, UK, NHS pack, NHS 5x5, terms, requests on; hints
`nhs_email_required`, `nhs_org_exists`, `nhs_org_unknown`, `nhs_claim_limit`: 2 unconfirmed per person).
`nhs_joinable_workspaces(key)` and `request_to_join_nhs(key, message, workspace, new name)` (hints
`nhs_org_not_on_ormo`, `nhs_requests_off`, `already_member`, `nhs_request_limit`: 3 waiting) use GL-32's checks,
moved unchanged into `private.make_join_request`; an admin still approves everyone.
`organisation_join_requests.nhs_key` marks them. Two people claiming at once: the second waits, then gets
`nhs_org_exists` (tested with two sessions). Until GL-36, confirm a claim in the SQL editor:
`update private.nhs_claims set status = 'confirmed', decided_at = now() where nhs_key = 'RR8' and status = 'unconfirmed';`
Tests: `supabase/tests/nhs_directory.sql` (67 checks), `cross_tenant.sql` (four cases),
`organisation_purge.sql` (claims), `scripts/nhs-directory.test.ts`. No screen uses it until GL-35.

### GL-35 NHS sign-up screens

**Done, merged (#201) (26/12/2026); `notify-join-request` version 21 deployed first.** No database change.
Prompt: `docs/nhs-signup-plan.md`. `/signup/setup` asks for the sector first (NHS is picked already for an
NHS address, `looksLikeNhsEmail`); NHS opens `components/auth/nhs-signup.tsx`: a search box over
`nhs_directory_list()`, loaded once and searched in the browser (`lib/nhs-search.ts`: names, former names,
hospitals, towns, initials; 8 shown; nation filters). Already on ORMO: GL-32's `ChooseTeam` and
`PendingRequest`, which now take a `JoinSource`, with workspaces called "directorate or team". First:
suggested directorates by kind, one tick for authority and terms, then `create_nhs_organisation`; if a
colleague gets there first, the join screen shows instead. "My organisation isn't listed" goes to the
ordinary wizard with the NHS pack. Without a confirmed NHS address the list shows no one's membership and
asks for the NHS email. A waiting request opens on return (`hooks/use-nhs-requests.ts`, every 30 s).
Settings › Requests to join, the team admin panel and the admins' email say that an NHS address doesn't
show where someone works. Tests: `lib/nhs-search.test.ts` (against the reviewed CSV),
`components/auth/nhs-signup.test.tsx`, `_shared/join-request-email.test.ts`, `e2e/nhs-signup.e2e.ts`
(every response replaced; run locally against a stand-in API at 1280 and 375px, not on production).
Claims are still confirmed in the SQL editor, with no email, until GL-36.

### GL-36 NHS claims and keeping the list current [DB, edge function]

**Done, merged (#202) and applied (26/12/2026); `nhs-operator` version 1 deployed first** (byte-identical to the
repo; its test call read the live NHS register, and a call without a key gets 401). SQL run by Chris; all 12
functions and the directory on production md5-identical to the local build. No real email sent yet. Migration
`20261226210000_gl_36_nhs_claims`, run by hand through `docs/sql/gl-36-run-in-sql-editor.sql` (which also adds
the operator and the Vault secret `nhs_operator_url`). `private.platform_operators` (SQL editor only) lists who runs
ORMO; every operator RPC also needs a Microsoft or two-step sign-in (hint `operator_sign_in`).
`operator_nhs_claims()`, `operator_decide_nhs_claim(claim, confirm | release | move, key, note)`,
`operator_nhs_checks()`, `nhs_merger_notice(org)` (admins). The job `vpmo-nhs-operator` (every 15 minutes) calls the
edge function `nhs-operator` only when a claim hasn't been emailed or the monthly register check is
due (from 08:00 London on the 1st). It also withdraws waiting requests to a released organisation.
`private.close_nhs_organisation(key, successors)` is for later directory migrations. 33 missing codes filled; only
Scotland's seven national bodies have none. The check uses the open ODS ORD API: its FHIR R4 replacement needs
onboarding and a key, so move to it before ORD retires (September 2027, under review). Tests:
`supabase/tests/nhs_claims.sql` (59 checks), `cross_tenant.sql` (five cases).
Edge function `nhs-operator` (verify_jwt on, service role only; `{"test": true}` reads the register and sends or
records nothing): `_shared/nhs-operator.ts` (emails) and `_shared/nhs-register.ts`, the only code that talks to the
register. It reads the changed records for six kinds of organisation, then each one's own record, because a merged
trust stays "Active" and only its successor entry shows the merger. Front end: `/operator` (account menu › NHS
claims, operators only; `components/operator/`), `components/nhs-merger-banner.tsx` in the shell for admins with the
NHS pack, `services/nhs-operator.ts`. Tests: `_shared/nhs-operator.test.ts`, `nhs-operator-page.test.tsx`.
Not covered by the check: Scotland's seven national bodies (no code), and entries whose kind in the register isn't
one of the six (NHS England, UKHSA, HSSIB).

### Fixes from the full test (23/12/2026, outside the numbered plan) [DB]

**Done, applied and merged (#191):** migration `20261223213000_full_test_fixes`
(`docs/sql/full-test-fixes.sql`), run by Chris and checked 26/12/2026 (all five functions md5-identical to
the local build; both new RPCs closed to `anon`). (1) Two-step: `AuthGate` asks for the authenticator code after
a password sign-in when the person has a verified factor (`needsTwoStepCode`, `services/mfa.ts`), and
so does the password reset page; Microsoft sessions aren't asked. The app enforces this, not the
database: only an organisation's own "Require two-step" rule stops an `aal1` session reading data
through the API (closed on 26/12/2026, below). (2) `private.document_defaults` clears `project_id` on a business case's document, so
documents can be uploaded to a project's case. (3) `decide_business_case(version, decision, comment)`:
PMO / admins decide a submitted version no approval route covers, recorded as a one-step approval gate
(hint `business_case_gate` when a route exists). (4) Benefits › a benefit: Add measure and Edit
(`components/benefits/measure-dialog.tsx`), with targets per period, blanks stepped evenly
(`lib/measure-targets.ts`). (5) Tasks can't be issued to a member who can't open the project (hint
`assignee_no_access`; `people_without_project_access(project)` greys them out in the form); people without
a login are unaffected. Tests: `supabase/tests/full_test_fixes.sql`, `cross_tenant.sql` (two cases),
`services/mfa.test.ts`, `lib/measure-targets.test.ts`. Found, not changed: benefit periods are created
only when an organisation is set up (one year) and nothing adds later ones;
`supabase/tests/benefits_pathway.sql` fails at set-up (its second organisation has no subscription row).

### Benefit periods roll forward (26/12/2026, outside the numbered plan) [DB]

**Done, merged (#193) and applied (26/12/2026):** migration `20261226140000_benefit_periods_roll_forward`
(`docs/sql/benefit-periods.sql`), run by Chris; both functions and both views on production md5-identical
to the local build, 12 periods in all six organisations, planned progress for the first year unchanged. Every organisation had only the four quarters seeded when it was created.
`private.extend_benefit_periods(org, years_ahead default 2)` continues each organisation's own quarters
to the end of this year plus two; nightly job `vpmo-extend-benefit-periods` (03:20 UTC), and
`create_organisation` calls it. `v_benefit_period_values`: planned progress no longer depends on how
many periods exist (a period without a target holds the latest one before it; a benefit with no targets
steps evenly over the four quarters of the year it starts in). `v_benefit_realisation` reads the periods
once instead of five times per benefit (500 benefits: 1.3 s to 0.09 s with JIT off, as on production);
same figures on every date from an organisation's first period. Front end: the measure form opens on one
year with "Add another year", and the last target filled in is the final one (`readTargets`,
`targetWindow`, `lib/measure-targets.ts`); clearing a target deletes it; tables, charts and the approval
queue hold the last target after it (`targetAt`), and the realisation chart stops at the last period in
use (`periodsInUse`, `services/benefits-value.ts`). Tests: `supabase/tests/benefit_periods.sql`,
`lib/measure-targets.test.ts`, `services/benefits-value.test.ts`. Known limit: changing the financial
year in Settings doesn't move the quarters.

### Two-step enforced in the database (26/12/2026, outside the numbered plan) [DB]

**Done, merged (#194) and applied (26/12/2026):** migration `20261226150000_two_step_in_database`
(`docs/sql/two-step-in-database.sql`), run by Chris; all 15 functions on production md5-identical to the
local build and closed to `anon`. Nobody on production had two-step set up at the time. `private.two_step_owed()`
(PL/pgSQL; true for a password or emailed-link session below `aal2` when the person has a verified factor)
is checked in the 11 membership helpers, `org_access_problem`, `assert_org_session` and the read-only
trigger, so without the code no organisation's data can be read or written, whatever the organisation's
own rule. Microsoft sessions and claims without `session_id` are unchanged. Cost about 0.02 ms a helper
call. `AuthGate` reads the memberships again once the code is entered; a browser signed in before two-step
was set up gets the blocked screen with the code box. Tests: `access_rules.sql` (50 checks). New
membership helpers must include `and not (select private.two_step_owed())` beside the GL-23 condition.

### Create, restore and small fixes from the full test (26/12/2026, outside the numbered plan)

**Done, merged (#194).** No database change (RLS already allowed all of it). New: New change request (project RAID log and
Governance › Changes) and New assumption (project and programme), `components/raise-record.tsx`; Add
review on a benefit (`benefits/review-dialog.tsx`); Portfolio › Roadmap: New roadmap, Add item (project
or planned initiative) and Edit items (`components/roadmap/roadmap-items.tsx`); Settings › Data ›
Archived items: admins and PMO restore portfolios, programmes and projects, parent first (sample data
is left out: it has its own controls). Also: acronyms keep their capitals (`inSentence`); an existing link
says so; the option form gives the allowed ranges; "Start the business case" follows the role in the
request's own workspace; form labels are joined to their fields. Board slides: long names are cut to
one line (`oneLine`), programme headlines keep to two lines, and rows always end above the decisions
band (single-line rows when there are many).

Follow-up (26/12/2026), no database change: Raise risk / Raise issue now show on every off-track
dependency people can edit, wherever it opens (register, project and programme Dependencies tab, map):
the form is `components/raise-from-dependency.tsx`, opened by `DependencyPanel` itself. In the register a
dependency's title opens that panel, with Edit on it (editors used to go straight to the edit form, so
never saw the buttons). A typed owner nobody has is refused instead of saved as no owner
(`lib/typed-person.ts`; also the issue raised from an invalidated assumption). The benefits handover
button says "Complete handover": it never closed the project.

Phone width (26/12/2026), layout only: no page scrolls sideways at 390px or 360px (64 pages checked).
Causes: grids with no column set at the base size (use `grid-cols-1`), selects as wide as their longest
option (`max-w-full`), link buttons that don't wrap, and an `sr-only` table heading whose scroll box
wasn't `relative`. The app was also checked in Firefox and WebKitGTK.

---

## Not for Claude Code (me)

- Stripe: confirm the webhook endpoint points at production `stripe-webhook`; run a full test-mode cycle; then live keys and prices.
- Supabase: compute upgrade; leaked-password protection on; confirm email confirmation is required.
- Cloudflare Turnstile widget, `VITE_TURNSTILE_SITE_KEY` and the Supabase CAPTCHA secret.
- Confirm the production edge-function secrets: `RESEND_API_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` and the Stripe keys.
- Legal review of GL-7 before it merges.
- Sign-in security (with GL-23 to GL-29): Supabase → Authentication → Sessions: time-box 12 hours
  and inactivity timeout 2 hours (Pro plan); leaked-password protection on; Turnstile on.
  Microsoft publisher verification (`docs/auth-setup.md` d). A calendar reminder a month before the
  Entra client secret expires. A short customer-facing "Microsoft sign-in and permissions" page
  for IT teams (what ORMO asks for, what it doesn't, how to restrict it with "Assignment
  required"). A standard DPA ready to send (GL-7). An external penetration test before the first
  NHS customer.

## Progress

- [x] GL-1 Migrations  - [x] GL-2 Cron  - [x] GL-3 Hide dead ends  - [x] GL-4 Read-only  - [x] GL-5 Banners  - [x] GL-6 Billing emails  - [ ] GL-7 Legal pages (legal review)
- [x] GL-8 Sector  - [x] GL-9 Sample data  - [x] GL-10 Cross-tenant  - [ ] GL-11 Closure (first purge by hand)  - [x] GL-12 Bugs  - [x] GL-13 Notifications  - [x] GL-14 Committee packs
- [x] GL-15 Reminders  - [x] GL-16 Pack overflow  - [x] GL-17 Multi-tenant  - [x] GL-17b Refresh under RLS  - [x] GL-18 Bundle  - [x] GL-19 Clean-up 0.2  - [x] GL-20a–d Components  - [x] GL-21a–c Adapters
- [x] GL-22 Collections
- [x] GL-23 Require Microsoft sign-in  - [x] GL-24 Sessions  - [ ] GL-25 SCIM (designed)  - [x] GL-26 Removed members  - [x] GL-27 Identity  - [x] GL-28 Two-step  - [x] GL-29 Sign-in audit
- [x] GL-30 People without a login  - [x] GL-31 Project sharing in the organisation
- [x] GL-32 Choose a team when asking to join
- [x] GL-33 Shared domains  - [x] GL-34 NHS directory  - [x] GL-35 NHS sign-up screens  - [x] GL-36 Claims and upkeep

Status checked on production 07/12/2026: GL-13, GL-16, GL-17b and GL-22 are applied and their PRs
merged. GL-11 section D has run (`profiles_id_fkey` is gone) and all six Vault secrets exist
(`organisation_purge_url`, `organisation_export_url`, `notification_email_url`, `billing_notice_url`,
`report_notify_url`, `report_notify_service_key`); the purge stays in `dry_run` and none has run, as
no organisation has asked for deletion. GL-14c section D has run (`committee_packs` is gone). Open:
GL-7 (legal review), GL-11 (first purge by hand, once a deletion falls due), GL-25 (decisions D1–D4
in `docs/design/scim.md` and an Entra test tenant).
