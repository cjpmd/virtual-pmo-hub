# Planner import (one-way)

Build plan Phase 5, D6 = keep, scoped down to a **one-way pull of Planner Basic plans**. People
link a Planner plan to an ORMO project (when creating the project, or from Plan › Tasks); the plan's
buckets, tasks, dates, progress, priority and assignees come into the project and refresh every 15
minutes. Nothing is ever written to Microsoft. Planner Premium, write-back, conflicts and the
directory sync (the old two-way prototype behind `VITE_PLANNER_SYNC`) are out of scope.

Migration `20261212230000_planner_import` (proposal and decisions: `docs/sql/planner-import.sql`),
edge function `planner-sync`, front end behind `VITE_PLANNER_IMPORT` (on since 14/12/2026 in `.env`).

## How it works

- **Each person connects their own work account** (delegated permissions, authorisation code +
  PKCE, `/organizations` authority so personal accounts can't connect). Scopes: `Tasks.Read`,
  `User.ReadBasic.All` (to read assignees' names and emails), `offline_access`, `openid profile email`. Neither Graph scope needs admin
  consent by default, but most universities and NHS trusts block user consent, so expect their
  Microsoft 365 admin to approve the app once ("Request admin approval" appears on Microsoft's
  screen).
- **Refresh tokens are encrypted by the edge function** (AES-GCM, `PLANNER_TOKEN_KEY`) and stored
  as ciphertext in `private.planner_accounts`, which only the service role can read. Microsoft
  rotates the refresh token on use; the function stores each new one.
- **A link syncs as the person who made it.** If they disconnect, or Microsoft refuses their token
  (left the organisation, password reset, consent withdrawn), the link shows "Needs a connected
  account" and anyone who can edit the project can choose **Use my Microsoft account**.
- **Sync** (`planner_apply_sync`, one transaction per plan): buckets matched by Planner id
  (duplicate names get " (2)"); tasks matched by Planner id, updated only when Planner's etag
  changed; tasks gone from Planner are soft-deleted (and restored if they come back).
- **Assignees** are matched to the organisation's people **by email** (mail, else UPN; guests
  never). Anyone not in People is **added as a person without an ORMO login** (GL-30) with their
  Microsoft display name and email, bookable, so tasks keep their assignees and show in resource
  planning. If they later join ORMO with that email, the record becomes theirs. Admins can switch
  this off in Settings › Integrations ("Add Planner assignees to People"); then those assignments
  are left off the task. Assignees with no usable email are counted on the project's banner. Percent complete → status (0 not started, 1–99 in progress, 100 done); Planner
  priority 0–1 critical, 2–4 high, 5–7 moderate, 8–10 low; dates as Europe/London calendar days.
- **Planner owns the synced fields.** A trigger refuses people's changes to a synced task's title,
  status, percent, dates, bucket, priority, deletion and assignees (hint `planner_managed`); ORMO-only
  fields (milestone, sprint, story points, labels, effort) stay editable. Plan › Tasks is read-only
  for a linked project, with a banner, Sync now and Unlink.
- **Unlink** keeps every task as an ordinary, editable ORMO task. Nothing is deleted anywhere.
- Read-only organisations aren't synced. Not synced: descriptions, checklists, attachments,
  comments, labels (Planner categories). Planner Premium plans don't appear.

## To switch it on (Chris)

1. **Entra app registration** (your tenant, Entra admin centre → App registrations). Reuse the
   "Sign in with Microsoft" app or create "ORMO PMO Planner":
   - Supported account types: *Accounts in any organizational directory (multi-tenant)*.
   - Redirect URI (Web): `https://pmo.originoverthrow.com/connect-microsoft/callback` (add preview
     hosts if you test there, and list them in `PLANNER_ALLOWED_ORIGINS`).
   - API permissions → Microsoft Graph → Delegated: `Tasks.Read`, `User.ReadBasic.All`,
     `offline_access`, `openid`, `profile`, `email`.
   - Certificates & secrets → new client secret; put a calendar reminder before it expires.
   - Publisher verification (Microsoft Partner Network ID for OriginOverthrow) so customers' IT
     teams see a verified publisher.
2. **Edge-function secrets** (Supabase → Edge Functions → Secrets):
   `PLANNER_CLIENT_ID`, `PLANNER_CLIENT_SECRET`, `PLANNER_TOKEN_KEY` (run
   `openssl rand -base64 32`; keep a copy somewhere safe: losing it means everyone reconnects),
   optional `PLANNER_ALLOWED_ORIGINS`, `PLANNER_TIME_ZONE`. `APP_URL` already exists.
3. ~~**Apply the migration**~~ done 14/12/2026 (SQL editor, recorded `20261212230000`).
   ~~Deploy `planner-sync`~~ done 14/12/2026 (version 5, verify_jwt on); a scheduled call answers
   `{"synced":0,"failed":0}`. Secret names are case-sensitive: lower-case names aren't found and
   the function answers 503 `planner_not_configured`.
4. ~~**Vault secret**~~ done 14/12/2026. For the 15-minute job:
   `select vault.create_secret('https://xvdlmtkzfmbcegkmampz.supabase.co/functions/v1/planner-sync', 'planner_sync_url');`
   (it reuses `report_notify_service_key`).
5. ~~**Front end**~~ done 14/12/2026: `VITE_PLANNER_IMPORT="true"` in the committed `.env`.
6. **Test tenant**: your free Entra tenant has no Planner. Add one or two Microsoft 365 Business
   Basic licences, create a plan with a few buckets, tasks, dates and assignees, and run the
   checklist below.

## Manual test checklist

- Settings › Integrations › Connect Microsoft account → Microsoft consent → back on Integrations,
  "Connected as …".
- New project → Task source → Import from Microsoft Planner → pick the plan → create. The project's
  Plan › Tasks shows the banner and the plan's buckets and tasks; a toast reports the counts.
- Change a task in Planner (title, % complete, due date, assignee, move bucket) → Sync now → it
  updates.
- Assign a Planner task to someone who isn't in ORMO → after the sync they're in Resources › People
  with a "No ORMO login" chip and on the task. Switch "Add Planner assignees to People" off, assign
  someone else new, sync → they aren't added and the banner counts an unmatched assignment. Delete a task in Planner → it disappears from ORMO.
- Try to edit a synced task in ORMO → "These tasks come from Microsoft Planner".
- An existing project → Plan › Tasks → Import from Planner → its own tasks stay, the plan's arrive.
- Unlink → tasks stay and become editable.
- Disconnect in Settings → the project banner says it needs a connected account → Use my
  Microsoft account (as someone else who can edit it) → syncing again.
- Wait 15 minutes after a Planner change without pressing Sync now → it arrives.

## Which plans are listed (15/12/2026)

The picker lists Planner Basic plans from `/me/planner/plans` plus personal (roster) plans from the
preview API's `/me/planner/rosterPlans` (best effort; ignored if Microsoft refuses it). Kept
containers: group, roster, user (personal plans made in the new Planner without a group) and
teamsChannel; left out: project (Premium), driveItem and plannerTask (Loop / OneDrive / sub-plans).
Microsoft's lists can miss plans (brand-new ones, some personal plans), so the picker also takes a
pasted plan link (`src/lib/planner-link.ts`: new Planner, tasks.office.com and Teams links, or a bare
id); `link` still checks access and the plan kind. Plan details fall back to the preview API on a
v1.0 404. The app runs on `ormo-pmo.originoverthrow.com`: `PLANNER_ALLOWED_ORIGINS` and the Entra
redirect URIs must include it.

## Sync modes (23/12/2026)

When importing a plan (Plan › Tasks › Import from Planner, or a new project's Task source), people
choose what happens afterwards:

- **Keep in sync with Planner (read-only here)**, the default: tasks update from Planner every 15
  minutes and can't be changed in ORMO. Everything else in ORMO works as usual.
- **Import once and manage in ORMO**: the plan is imported and then unlinked straight away, so the
  tasks are ordinary ORMO tasks. Nothing goes back to Planner.

A synced project can switch to managing in ORMO at any time with **Stop syncing and manage in ORMO**
(the old Unlink). Two-way modes (ORMO wins, Planner wins) are listed as coming soon; design in
`docs/design/planner-sync-modes.md`, database proposal in `docs/sql/planner-two-way.sql`.
