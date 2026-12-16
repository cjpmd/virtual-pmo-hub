# Performance notes

## Homepage LCP (16 December 2026)

Visitor baseline for 9–16 December: sitewide LCP p75 5,000 ms (172 readings); `/` LCP p75 5,616 ms and FCP p75 2,714 ms (44 readings each). Good targets are LCP ≤2,500 ms and FCP ≤1,800 ms. Other pages had fewer than 30 LCP readings, so cannot be reliably ranked.

The initial homepage previously contained only a session-loading splash; a local browser check identified the main product screenshot as its LCP candidate after JavaScript. Public content now ships in initial HTML, with a homepage-only head script retaining the splash before paint for a saved session, blocked storage or a potentially brokered frame session. The hint is not authentication. Confirmed sign-ins still redirect to `/portfolio`; invalid saved sessions show the homepage once Supabase resolves them. JavaScript-disabled visitors see public content, as a browser-only session cannot be detected or redirected without JavaScript.

The main screenshot has an explicit route preload matching its high-priority image URL and reserved dimensions. Below-page tour images are lazy-loaded with dimensions retained; an uncached tab image may download when first opened. No database, access rules, fonts or visual design were changed for this optimisation.

Production improvement remains unmeasured until publication and at least 30 fresh homepage readings. Local checks verify the presentation and loading path, not a production speed gain. Readings do not distinguish new visitors from returning signed-in visitors.

## Rule: measure as a signed-in user, through RLS

Performance is always measured the way the app runs: `set role authenticated` with `request.jwt.claims` (and `request.jwt.claim.sub`) set to a real member, never as `postgres`. RLS is part of the cost; bypassing it hid an 8 s query behind a 190 ms one. `supabase/tests/health_timings.sql` does this:

```sh
psql "$DATABASE_URL" -v uid=<profile id> -v org=demo-university -f supabase/tests/health_timings.sql
```

It selects `sum(length(h::text))` so every column is computed; `count(*)` alone lets the planner skip the expensive ones.

## Health views

### Timings (signed-in organisation admin, RLS on)

|                                                 | Project health | Programme health | Portfolio health |
| ----------------------------------------------- | -------------- | ---------------- | ---------------- |
| Hosted, demo organisation (37 projects), before | 8.4 s          | 6.8 s            | 5.9 s            |
| Hosted, demo organisation, after both fixes     | 92–131 ms      | 150–159 ms       | 238–286 ms       |
| Local, demo organisation (39 projects), after   | 68 ms          | 46 ms            | 107 ms           |
| Local, 500-project organisation, after          | 443 ms         | 857 ms           | 1.44 s           |

Before the fixes the 500-project organisation timed out on all three (over 280 s locally). The local sandbox is several times slower than hosted (the demo organisation's project health took 25 s locally against 8.4 s hosted before the fixes), so read the local figures for scale. The 500-project organisation hasn't been measured on the hosted project; see below.

### What was slow, and the fixes

1. **RLS helpers called per row** (`rls_array_helpers`). Every policy called a security-definer helper (`is_workspace_member(workspace_id)`, `can_edit_project(project_id)`, ...) for every row read, thousands of calls per health query. Policies now compare against arrays computed once per statement: `workspace_id = any ((select private.my_workspace_ids())::uuid[])`. The `::uuid[]` cast matters: without it Postgres reads `any ((select ...))` as a row sub-query. `supabase/tests/rls_matrix.sql` showed identical permissions before and after (7 kinds of user × every table × read, update, delete, insert).
2. **Work repeated inside the views** (`health_views_single_pass`).
   - The project dimensions CTE was inlined, so each dimension was computed three times per project.
   - `benefit_dimension_health()` was called per project and per programme, and each call recomputed `v_benefit_realisation` for every benefit.
   - `v_portfolio_health` ran five correlated sub-queries per portfolio.

   Each piece is now computed once. `supabase/tests/health_views_snapshot.sql` showed identical output before and after, and the benefit rule matched the old function for all 539 local projects.

What remains: the views still compute every project the caller can see, then filter. A user in two organisations pays for both; with RLS bypassed (service role) a query covers every tenant. Cost now grows roughly linearly with project count, not with its square.

### JIT

The health views' estimated cost crosses `jit_above_cost`, and JIT compilation then dominates: locally `v_portfolio_health` took 9.9 s with JIT on against 114 ms with it off. The hosted project has `jit = off`. Keep it off on any database that serves the app (a branch, a self-hosted copy, local tests: `alter database <db> set jit = off`).

### Plan (not built yet)

Store computed health per project once an organisation passes **about 150 projects**:

1. **Table.** `project_health` (project_id PK, organisation_id, workspace_id, the five dimension ratings, overall, forecast_finish_date, forecast_basis, computed_at). RLS mirrors `projects`.
2. **Refresh on writes.** Statement-level triggers on the inputs (projects, work_items, milestones, risks, issues, benefits and benefit links, dependencies, status reports, `organisations.settings.health`) collect the affected project ids and recompute just those rows from the existing view logic, filtered to those ids. Settings changes recompute the organisation.
3. **Refresh nightly.** `pg_cron` recomputes every project, because time alone changes health (dates pass and tasks become overdue). It can run alongside the `health_snapshots` capture (`private.capture_health_snapshots`).
4. **Read path.** `v_project_health` keeps its columns. Below the threshold it computes on read as now. Above it, it reads the table. Callers don't change; programme and portfolio roll-ups read the same source.
5. **Check.** Run `scripts/health-parity.ts` against both paths before switching an organisation over.

Before building, measure the 500-project organisation on the hosted project (below), signed in through RLS. After the fixes above, cost grows roughly linearly; locally, portfolio health for 500 projects is 1.4 s, so about 150 projects still looks like the right point to switch.

## Financial views

Signed-in organisation admin, RLS on (`health_timings.sql` times these too):

|                                                            | `v_project_financials` | `v_programme_financials` | `v_portfolio_financials` | `v_projects` |
| ---------------------------------------------------------- | ---------------------- | ------------------------ | ------------------------ | ------------ |
| Hosted, demo organisation                                  | 2–20 ms                | 11–17 ms                 | 11–14 ms                 | 3–4 ms       |
| Local, demo organisation                                   | 8–11 ms                | 8–11 ms                  | 8–11 ms                  |              |
| Local, 500-project organisation (24 months × 4 lines each) | 42–48 ms (125 ms cold) | 42–48 ms                 | 42–48 ms                 | 41 ms        |

With the financials in place, health on the hosted demo was 95–116 ms (project), 162–170 ms (programme) and 246–258 ms (portfolio); locally for 500 projects 441–470 ms, 664–772 ms and 1.2–1.6 s, in line with the figures above.

The first version took 700 ms for 500 projects: the cut-off (latest closed month, else last month) was written as a lateral sub-query, inlined into the monthly-value filters, so `org_today` ran once per value. `20261006133444_financials_cutoff_once` computes it once per organisation in a materialised CTE.

### Benefits pathway (BP2)

The project and programme benefit dimensions now read capability health, which reads project delivery health. Computed naively (`v_project_health` joining `v_capability_health`), the delivery dimensions were worked out twice per query: +50% on 500 projects. The capability rule is now one table-free function, `private.capability_rag`. `v_capability_health` and the two roll-ups each call it with delivery health they have already computed, so it is computed once.

Signed in through RLS (`health_timings.sql`, now including the pathway views):

- **Hosted demo, warm:** project 77 ms, programme 105 ms, portfolio 184 ms; `v_capability_health` 54 ms, `v_outcome_health` 59 ms, `v_benefit_readiness` 68 ms, `v_outcome_indicator_health` 2 ms.
- **Local, 500 projects** (2 capabilities, 1 outcome and 2 indicators per project): project 634 ms, programme 1.09 s, portfolio 1.92 s. Before BP2: 599 ms, 1.01 s and 1.69 s.

For the comparison, the timing user must belong to one organisation only. The views' materialised CTEs compute every visible row before the outer organisation filter applies, so a member of both test organisations times both.

### Actuals import

`commit_actuals_import` for 2,000 rows across 400 projects of the 500-project organisation (local, signed in as its admin, rolled back): 2.0 s in replace mode, 1.4 s in add mode. Each row passes the `financial_values` triggers (tenant guard, closed month, audit). The local sandbox is several times slower than hosted.

## Measuring with a 500-project organisation

`scripts/seed-perf-org.sql` creates **Perf Test University** (slug `perf-test-university`):

- 25 programmes and 500 projects;
- per project: a baseline, four cost lines and 24 months of budget, actuals and forecast (`scripts/seed-perf-org-financials.sql`; one in seven over budget, one in eleven with an open-month overrun);
- per project: 3 buckets, 30 tasks, 6 milestones, 4 risks, 2 issues and 1 benefit;
- per project: 2 capabilities (with forecast history), 1 outcome with 2 indicators, linked to the benefit (`scripts/seed-perf-org-pathway.sql`);
- 60 people;
- dates relative to today, with a fixed mix of slipped, over-budget, overdue and closed work.

It refuses to run twice and has no members.

```sh
psql "$DATABASE_URL" -f scripts/seed-perf-org.sql      # about 40 s locally (financials and pathway included)
psql "$DATABASE_URL" -c "analyze"
```

Prefer a Supabase branch over the production project. There is no clean-up script: removing the organisation means deleting from every tenant table in dependency order, so treat it as permanent wherever it runs.

To time it, run as the owner (RLS bypassed), then as a signed-in member:

```sql
\timing on
select count(*), sum(length(h::text))            -- forces every column to be computed
from v_project_health h
where h.organisation_id = (select id from organisations where slug = 'perf-test-university');
```

`count(*)` alone is misleading: the planner skips the computed columns.

To see it in the app, add your profile to the organisation:

```sql
insert into organisation_members (organisation_id, profile_id, role)
select id, '<your profile id>', 'admin' from organisations where slug = 'perf-test-university';
```

Building the script found a bug: references past 999 were truncated (`RSK-1000` became `RSK-100` and collided). This is fixed in migration `20261006090010_ref_numbers_past_999`.

## Read-only trigger (GL-4)

`zz_org_read_only` (migration `20261110093319_gl_4_read_only`) runs before every insert, update and delete on the 136 tenant tables and `organisations`. Reads are unaffected: it is a trigger, not a policy. Per row it reads `auth.uid()` (system writes stop there), then does one primary-key lookup on `organisation_subscriptions`.

Signed in as an organisation admin through RLS, writable organisation. "Trigger" is the trigger's own time from `EXPLAIN ANALYZE`; "total" is the whole statement with every other trigger on the table.

|                                                           | Trigger                  | Total without | Total with |
| --------------------------------------------------------- | ------------------------ | ------------- | ---------- |
| Local, project CSV import, 500 rows in one insert          | 17.9 ms (13.1–18.5)      | 331 ms        | 324 ms     |
| Local, lessons CSV import, 500 rows                        | 16.5 ms (13.4–18.3)      | 325 ms        | 326 ms     |
| Local, single project update                               | 0.07 ms (0.06–0.12)      | 3.5 ms        | 3.6 ms     |
| Hosted, single project update (demo organisation), warm    | 0.11 ms                  |               | 4.1 ms     |
| Hosted, the same, first (cold) run                         | 2.0 ms                   |               | 72.8 ms    |

Local figures are medians of 7 runs, each in its own rolled-back transaction. About 0.035 ms a row: roughly 5% of a 500-row import and 2–3% of a single update, inside the run-to-run noise of the totals. A board paste moves one task, so it is the single-row case. A storage upload adds one call of the same lookup.

## Multi-tenant health refresh (GL-17, 12/11/2026)

Measured on the local Postgres only (no Supabase branch without Pro): 1, 2 and 5 copies of the
500-project perf organisation (`scripts/perf-multi-tenant/run.sh`; no schema change), `jit = off`
as hosted. `scripts/seed-perf-org.sql` now sets `trial_ends_at` (it failed GL-4's trial constraint). Local is several times slower than hosted (the demo organisation's
project health took 25 s locally against 8.4 s hosted before the 0.5 fixes), so read the figures
for how they grow, not as hosted times. Each run is in a rolled-back subtransaction; medians of 3
unless marked (best of 2, or one run). Production on 12/11/2026: 4 organisations, 44 projects
(largest 43).

| Local, ms                                         | 1 tenant (500 projects) | 2 tenants (1,000) | 5 tenants (2,500) |
| ------------------------------------------------- | ----------------------- | ----------------- | ----------------- |
| `refresh_health_current(one org)` (every edit, via the queue) | 3,938       | 12,794            | 62,295 (best of 2) |
| — `live_project_health(org)`                      | 1,302                   | 4,340             | 20,431            |
| — `live_programme_health(org)`                    | 1,530                   | 3,229             | 17,502            |
| — `live_portfolio_health(org)`                    | 1,703                   | 5,335             | 28,371            |
| `refresh_all_health_current()`                    | 3,646 (best of 2)       | 25,390 (best of 2) | 332,732 (best of 2) |
| Nightly `full_health_refresh_and_check`           | 7,780 (best of 2)       | 48,111 (best of 2) | 710,812 (one run) |
| `capture_health_snapshots()` (02:15, all orgs)    | 4,570 (best of 2)       | 14,464 (best of 2) | 85,568 (one run)  |
| Signed-in admin of one org: `v_project_health`    | 576                     | 548               | 671               |
| Signed-in admin of one org: `v_portfolio_health`  | 2,137                   | 1,640             | 1,782             |
| Signed-in admin of one org: `project_health_current` | 0                    | 1                 | 0                 |

What it shows:

- **One organisation's refresh grows faster than the tenant count:** 3.3× at 2 tenants, 16× at 5
  (expected 2× and 5× from the handover note). The refresh runs as the owner (no RLS), and the
  views' materialised CTEs compute every tenant's rows before the organisation filter, with joins
  across the whole set. Every edit queues one of these for its organisation, so at 5 tenants of
  this size a writer would wait about a minute locally (roughly 20 s hosted) for "Updating
  health…", longer than the 10-second drain interval.
- **The nightly refresh grows with the square or worse:** 7.8 s → 48 s → 711 s locally (about
  4 minutes hosted at 5 tenants). `check_health_current` recomputes everything a second time.
- **Signed-in reads don't grow:** RLS limits them to the member's organisation, and the app reads
  the stored `*_health_current` tables (under 1 ms).
- `capture_health_snapshots` (one pass over all organisations) also grows faster than linear:
  4.6 s → 14 s → 86 s.

### The options, measured at 5 tenants (same data)

| Option (handover §"Pre-second-customer task") | One org's refresh, local | Result |
| --- | --- | --- |
| Today (owner, no RLS) | 62.3 s (project 20.4 + programme 17.5 + portfolio 28.4) | grows with tenants |
| **C. Refresh with an organisation member's claims (RLS)** | **4.4 s** (project 1.6 + programme 1.0 + portfolio 1.7), same as 1 tenant (4.5 s) | flat |
| B. Drop `MATERIALIZED` from the 12 views' CTEs | 79.5 s (project 25.3 + programme 19.9 + portfolio 30.8); signed-in `v_portfolio_health` 5.8 s (from 1.8 s) | worse; identical output (0 rows differ) |
| A. Organisation-scoped functions | not built; would cost about the 1-tenant figure (4.5 s), like C | flat, but every view becomes a function |

Option C was timed by running copies of the three `live_*` functions as security invoker, signed
in as an admin of tenant 1 (`options.sql`); option B by rewriting the views without
`MATERIALIZED` inside a rolled-back transaction (`option_b.sql`), which kept every row identical
but let the planner choose worse plans and still not push the organisation filter down.

### Recommendation: C, then make the nightly jobs per organisation (decided 12/11/2026: C, built as GL-17b)

Run each organisation's refresh under RLS as that organisation, instead of as the owner:

- `refresh_health_current(org)` sets `role authenticated` and the claims of one of that
  organisation's admins (there is always one: the last admin can't leave or be demoted) for the
  three reads, then writes the `*_health_current` rows as now. Same for
  `health_current_mismatches` (the nightly check).
- Cost per refresh stays about what one tenant costs (4.4 s locally at 5 tenants, against 62 s),
  so the nightly run grows linearly: about 5 × (4.4 + 4.4) ≈ 45 s locally at 5 tenants, against
  711 s.
- RLS overhead is already in the 4.4 s (it is the signed-in path the app's reads take every day).
- Caveats to settle in the build package: what an organisation with no member left does (skip it;
  the purge removes it anyway); a dedicated refresh role is not an option (no session setting may
  bypass a guard, CLAUDE.md); archived workspaces cap roles at viewer but stay readable, so the
  rows are the same; `entity_shares` only adds rows from other organisations, which the
  `organisation_id = p_org` filter already drops. Check with `health_current_mismatches` against
  the owner's result for every organisation before switching.
- Also make `capture_health_snapshots` read the stored `*_health_current` rows (refreshed minutes
  before) or run per organisation the same way: it is the other job that grows faster than linear.
- Option A remains the longer-term shape if the views ever need organisation-scoped ad-hoc use;
  it isn't needed for the refresh.

Timing: not urgent at production's size (44 projects in total), but do it before a second
organisation with more than about 150 projects goes live: at 2 tenants of 500 projects one
organisation's refresh already takes 3.3 times as long.

### GL-17b built: option C (16/11/2026, local only, not applied)

Migration `20261116142515_gl_17b_health_refresh_rls` (`docs/sql/gl-17b-health-refresh-rls.sql`).
`SET ROLE` is refused inside SECURITY DEFINER functions (and the refresh is reached through them), so
the live reads moved into reader functions owned by `authenticated` (no BYPASSRLS): the caller sets an
organisation admin's claims for the reads only and restores them, then writes as the owner. Re-measured
with `scripts/perf-multi-tenant/run.sh` (each tenant now has an admin, `member.sql`), same data and
method as above:

| Local, ms (median of 3; nightly and all-org capture best of 2) | 1 tenant | 2 tenants | 5 tenants | 5 tenants before |
| --- | --- | --- | --- | --- |
| `refresh_health_current(one org)` | 5,412 | 4,233 | 4,189 | 62,295 |
| — RLS readers (project + programme + portfolio) | 3,605 | 4,014 | 3,871 | (owner: 70,293) |
| `refresh_all_health_current()` | 3,973 | 7,834 | 18,596 | 332,732 |
| Nightly `full_health_refresh_and_check` | 7,889 | 16,997 | 38,858 | 710,812 |
| `capture_health_snapshots()` (all orgs) | 3,478 | — | 27,767 | 85,568 |
| `capture_health_snapshots(one org)` | — | 4,749 | 13,187 | — |
| Signed-in admin: `v_project_health` / `v_portfolio_health` | 546 / 1,566 | 483 / 1,469 | 500 / 1,717 | 671 / 1,782 |

- One organisation's refresh is now flat (about 4 s locally at any tenant count); the nightly
  refresh-and-check grows linearly (about 7.8 s per tenant) instead of with the square.
- Parity: `supabase/tests/health_refresh_rls.sql` at 5 tenants found 0 differences for every
  tenant between the RLS readers and the owner's reads (project, programme, portfolio and the snapshot
  rows against the pre-GL-17b capture selects), and `check_health_current` reported 0 mismatches after
  a full refresh. Production (read-only, 16/11/2026): the same reads as each organisation's admin hash
  identically to the owner's for all 4 organisations.
- Left as it was: `capture_pathway_snapshots` (called by the capture) still reads as the owner across
  all tenants; it is most of a single-organisation capture at 5 tenants (13 s of which the health part
  is about 4 s, so the status-report trigger's capture still grows). A follow-up could move it to the
  same reader pattern.

