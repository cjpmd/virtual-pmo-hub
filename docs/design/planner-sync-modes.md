# Planner sync modes: read-only, import once, and two-way

Status: approved by Chris 23/12/2026 with every recommendation (D1–D8 below). Phase 1 (modes 1
and 2) is being built; the two-way SQL is proposed in `docs/sql/planner-two-way.sql`. Covers build plan Phase 5.1 and 5.4 for
Planner Basic, on top of the one-way import (`docs/planner-import.md`, migration
`20261212230000_planner_import`). Decisions for Chris are marked **D1–D8** at the end.

## 1. The four modes

Each project linked to a Planner plan has one mode, chosen when the plan is imported and shown on
the project. ORMO-only features (RAIDD, milestones, gates, status reports, benefits, financials,
sprints, story points, dependencies, board slides) work the same in every mode; the mode only
decides who may change the **Planner fields** of a task: title, bucket, progress / status, start
and due dates, priority, assignees and (two-way only) the description.

| Mode | Planner → ORMO | ORMO → Planner | Planner fields in ORMO | When to use |
|---|---|---|---|---|
| **1. Synced from Planner (read-only tasks)** | every 15 min | never | read-only | The team works in Planner; the PMO reports, governs and adds RAIDD, milestones and benefits in ORMO. Today's behaviour. |
| **2. Import once, manage in ORMO** | once, at import | never | editable | Moving a team off Planner. The link is cut after the first copy; the plan in Planner is left as it was. |
| **3. Two-way, ORMO wins** | every 5 min | within ~1 min | editable | ORMO is the master; Planner is a convenience view for the team. |
| **4. Two-way, Planner wins** | every 5 min | within ~1 min | editable | Planner is the master; ORMO edits go back to Planner unless someone changed the same field in Planner first. |

"Wins" only matters when **the same field of the same task** changed on both sides since the last
sync. Changes to different fields, or on one side only, are all kept (a field-level merge). So in
mode 4 a PM in ORMO can move a due date and it reaches Planner; only if a team member also changed
that due date in Planner before the sync does Planner's value stay.

Switching: 1 ↔ 3 ↔ 4 at any time (project editors; see D3). Any mode → 2 ("Stop syncing and manage
in ORMO", today's Unlink). Mode 2 can't go back to syncing without a fresh import, because the two
copies have drifted.

## 2. What the user sees

- **Import** (New project › Task source, or Plan › Tasks › Import from Planner): after choosing the
  plan, four radio cards with the table's one-line descriptions. Modes 3 and 4 are shown only when
  the organisation allows two-way (D2) and the person's Microsoft connection has write permission;
  otherwise they're listed but disabled with the reason ("Your organisation hasn't allowed changes
  to be written back to Planner").
- **Project banner on Plan › Tasks**, worded per mode:
  - 1: "Tasks come from Planner plan *X* and are read-only here. Change them in Planner. Updated
    14:05 · Sync now · Open in Planner · Change mode".
  - 2: "Imported from Planner plan *X* on 23/12/2026. Managed in ORMO; Planner isn't updated."
  - 3 / 4: "Two-way with Planner plan *X* (ORMO wins / Planner wins). Last exchange 14:05 ·
    *n* changes waiting · *n* conflicts".
- **Task fields**: in mode 1 a lock icon and tooltip on every Planner field, and clicking one shows
  the reason instead of silently refusing (today it refuses with hint `planner_managed`). In 3 / 4
  a small Planner mark on synced fields; ORMO-only fields unmarked.
- **Conflicts** (3 / 4): a "Sync conflicts" list on the project, e.g. "Due date: ORMO 10/01,
  Planner 12/01; kept Planner's (Planner wins)". Each can be dismissed or flipped once by an editor
  ("Use ORMO's value"), which pushes or pulls that one field.
- **People**: assigning someone in a two-way project who has no Microsoft account in the plan's
  tenant keeps the assignment in ORMO only, with a note on the task ("Not in Planner: no Microsoft
  account"). People without an ORMO login (GL-30) who came from Planner already have one.

## 3. How two-way works

**Permission.** Two-way needs delegated `Tasks.ReadWrite` instead of `Tasks.Read`. Existing
connections keep read-only until the person reconnects; each customer's IT may need to approve the
app again, because "change your plans" is a bigger ask than "read your plans". Read-only and
import-once projects keep working without it.

**Whose name the change carries in Planner (D4).** Recommended: the person who made the edit in
ORMO, when their Microsoft account is connected with write permission; otherwise the project's sync
account (the person who linked the plan). Planner then shows real names for most edits.

**Base snapshot.** For every synced task ORMO keeps the values both sides agreed on at the last
exchange, plus Planner's etag, in a private table (`private.planner_task_state`: task id, project,
etag, base jsonb, base hash, updated). Every pull and push is a three-way compare per field:

```
ormo_changed    = ormo_value    != base_value
planner_changed = planner_value != base_value
both changed and different → conflict → mode decides (3: ORMO, 4: Planner), conflict logged
only Planner changed       → write to ORMO
only ORMO changed          → write to Planner
```

The rule lives in one pure function (`_shared/planner-merge.ts`), unit-tested, used by both pull
and push.

**Push (ORMO → Planner).** A trigger on `work_items` (and on assignees) for mode 3 / 4 projects
records the changed Planner fields in `private.planner_outbox` (one row per task, fields merged
while waiting, actor kept). `planner-sync` drains it: a `pg_net` call shortly after each write plus
a 1-minute cron as a fallback. Each task is a `PATCH /planner/tasks/{id}` with `If-Match` set to
the stored etag, which Graph requires on every task update. A 412 (someone changed it in Planner)
re-reads the task and runs the merge. Creates go to `POST /planner/tasks` in the mapped bucket;
descriptions to `/planner/tasks/{id}/details` (its own etag).

**Pull (Planner → ORMO).** The existing full-plan read, every 5 minutes for two-way projects
(15 for read-only). Graph's change-tracking (delta) for Planner exists only in the preview API, so
v1 keeps full reads; plans have tens to hundreds of tasks, which is cheap. Delta can replace it
later.

**No echoes.** After a successful push, the base and etag are updated to what was sent (Graph
returns the new etag with `Prefer: return=representation`), so the next pull sees no change. ORMO
writes made by the sync itself run as the service role and are skipped by the outbox trigger.

**Field map.**

| ORMO | Planner | Notes |
|---|---|---|
| Title | title | |
| Bucket | bucket | New ORMO buckets are created in Planner |
| Status / % complete | percentComplete | To do 0, In progress 50, Done 100. Blocked → 50, and stays Blocked in ORMO while Planner says 50 |
| Start, finish | startDateTime, dueDateTime | Dates in the organisation's time zone |
| Priority | priority | Urgent 1, Important 3, Medium 5, Low 9 |
| Assignees | assignments | Only people with a Microsoft account in the plan's tenant |
| Description | details.description | Two-way only |
| Story points, sprint, effort, milestone link, RAIDD links | — | ORMO only, never sent |
| Checklist, labels, attachments, comments | — | Not synced in v1 |

**Creates and deletes (D5).** Recommended: creating a task syncs both ways in modes 3 and 4.
Deleting in Planner removes the task from ORMO (soft delete, restorable from the task history).
Deleting in ORMO deletes in Planner in mode 3; in mode 4 ORMO only offers "Remove from ORMO's view"
and the task stays in Planner.

**Failures.** Push retries with backoff (Graph 429 / 503 honour Retry-After); after 5 failures
the change is shown on the project as "Couldn't update Planner: *reason*" with Retry. A lost
Microsoft connection pauses two-way (as today's sync does) and the banner says who must reconnect.

## 4. Data and security (SQL proposal comes later, per CLAUDE.md)

- `planner_plan_imports.sync_mode` (`read_only` | `two_way_ormo` | `two_way_planner`); import-once
  links are unlinked after the first sync, so they need no value. Default `read_only` (existing
  rows).
- `organisation_join_settings` or `organisations.settings.planner.two_way_allowed` (admins, D2).
- `private.planner_task_state`, `private.planner_outbox` (service role only, no client access).
- `public.planner_sync_conflicts` (organisation, workspace, project, task, field, ORMO value,
  Planner value, kept, decided by, at): RLS as `planner_plan_imports`, plus the `_select_shared`
  policy and the read-only trigger.
- `planner_managed_guard` allows people to change Planner fields when the project's mode is two-way;
  read-only stays as now.
- `planner_accounts` records the granted scopes, so the app knows who can write.
- Tests: `planner_import.sql` extended (mode rules, outbox trigger, guard by mode, conflict RLS),
  `cross_tenant.sql` cases for new RPCs, `_shared/planner-merge.test.ts` (every merge case), and a
  manual run against a real plan.

## 5. Phasing and effort

1. **Modes 1 and 2 made clear** (1 session; one small column, or none if import-once is only an
   immediate unlink): the mode choice at import, banners, lock icons with explanations, "Stop
   syncing and manage in ORMO".
2. **Two-way core** (3–4 sessions): permission and reconnect flow, base snapshot, merge function,
   outbox and push, conflict list, modes 3 and 4 for title, status, dates, priority and bucket.
3. **Two-way people and creates** (1–2 sessions): assignees, creating and deleting tasks,
   descriptions.

Calendar time: 3–4 weeks including testing against a real plan and the customer IT approval for
write permission.

## 6. How other products handle it (December 2026)

- **OnePlan** (Microsoft's partner for the Project Accelerator, and its recommended replacement for
  Project Online): Planner Basic integration is manual sync per plan, import and export; scheduled
  sync only for Planner Premium.
- **PPM Express**: reads Planner and never writes back; Planner stays the source of truth.
- **Planview PPM Pro with ProjectPlace**: one system "controls the plan"; the other side's items are
  read-only there. Equivalent to our modes 1 and 4 without field-level merge.
- **airfocus**: per integration, choose 1-way or 2-way; syncs title, description, bucket and labels.
- **Unito** (general sync tool): field-by-field mapping, each pair set to one-way or two-way.
- **Power Automate**: fine for one-way pushes; two-way loops are fragile without "last modified by"
  guards.

Takeaway: most PPM tools stop at read-only or "one side controls the plan". Field-level two-way
with a stated winner would be ahead of them, but the read-only and import-once modes cover most
PMO needs and should ship first.

## 7. Decisions (approved 23/12/2026: every recommendation)

- **D1** Build all four modes, or modes 1–2 now and two-way after customers ask.
- **D2** Two-way allowed per organisation by an admin setting (recommended, off by default).
- **D3** Who can choose or change a project's mode: project editors (recommended) or PMO / admins.
- **D4** Whose name Planner shows for ORMO edits: the editor when connected, else the sync account
  (recommended).
- **D5** Creates and deletes as in §3 (recommended), or two-way edits only with no creates/deletes.
- **D6** Default mode at import: Synced from Planner (read-only) (recommended).
- **D7** Two-way pull every 5 minutes (recommended) or keep 15.
- **D8** Conflicts: keep the winner automatically and log it (recommended), or hold the field for a
  person to decide.
