# ORMO PMO prototype

## Homepage LCP
- [x] Measure visitor LCP and identify the homepage screenshot and session-loading delay.
- [x] Show public content early only with no saved sign-in; retain the splash for saved or uncertain sessions.
- [x] Preload the main screenshot and defer lower-page tour images without restyling.
- [x] Verify first-paint behaviour, session presentation rules, desktop/mobile, 1,056 tests, lint (no errors), scripts typecheck and production build. Real-account signed-in end-to-end checking remains unavailable; redirect regression and saved-session presentation checks passed.
- [ ] Compare production LCP — waits on publication and at least 30 fresh homepage readings.

## SEO findings — approved scope
- [x] Replace generic workspace fallback metadata; public page metadata stays unchanged (the leftover Twitter account tag was already absent).
- [x] Add the approved static marketing/legal sitemap and robots discovery link, without generated lastmod dates.
- [x] Verify sitemap (HTTP 200 and valid XML), eight public pages' distinct metadata, 901 tests, lint and automatic build; the two shared-metadata findings remain unresolved because private pages still inherit fallback text. Live changes require publication.

## View demo
- [x] Add home-page and no-organisation demo entry buttons.
- [x] Wire email confirmation to the approved viewer RPC and demo portfolio, skipping organisation setup without enabling general organisation sign-up.
- [x] Verify 161 tests, lint (no errors), automatic build and public browser entry flow.
- [ ] Verify real email delivery, confirmed-account demo joining and portfolio reads — blocked: external unmanaged Supabase has no available authenticated test session; hosted Auth settings remain unverified.

## Forums and meetings D2
- [x] Build Boards list, forum details, meeting details and retain agenda/meeting mode.
- [x] Add decision target-meeting pickers, signals and detailed history.
- [x] Add approval milestone forum pickers and forum names; replace retired Settings list.
- [x] Verify focused tests and public preview/module loading.
- [x] Verify signed-in Boards, role controls, writes and light/dark layouts at desktop/375px — `e2e/boards.e2e.ts` (work package 0.1), full suite passing 21/10/2026; meeting details uses one reused meeting on "E2E Test Board (automated)".

- [x] Align header controls to the right and add an account menu with personal settings and prototype log out

- [x] Create the typed mock data and calculated health services
- [x] Build the shared application shell and reusable UI
- [x] Build the portfolio overview and programme detail experience
- [x] Add routed previews for future sections
- [x] Verify desktop, mobile, interactions, and displayed calculations
- [x] Build the full Project page using Ebbot as the primary demo record
- [x] Build editable Grid, Board, and Timeline task views with simulated Planner sync
- [x] Build project Status tab, health trends, report side panel, draft summaries, overrides, and timeline

- [x] Build Collections and the Digital Committee pack preview and snapshot flow

- [x] Build project and cross-project resource allocation views
- [x] Build project RAID analysis and portfolio risk register
- [x] Upgrade shared boards with saved Table, Kanban, Timeline, Calendar and Chart views
- [x] Add advanced table editing, grouping, summaries, reordering, resizing and bulk actions
- [x] Add column types, conditional colouring and item side panels
- [x] Add mock board automations
- [x] Add notifications, command palette and favourites
- [x] Add dashboard builder seeded with DTS Portfolio
- [x] Standardise task and milestone status legend
- [x] Expand the Projects portfolio table, KPIs and seeded views
- [x] Add CSV export and the New project multi-step flow
- [x] Verify the complete Projects portfolio experience
- [x] Extend milestone model and mock data across every project
- [x] Add milestone services and portfolio analytics
- [x] Build Milestones page with KPIs, lists, timeline, charts, and saved views
- [x] Add milestone sections to portfolio, programme, project overview, and committee pack
- [x] Add Milestones navigation and route metadata
- [x] Verify milestone management across desktop and mobile
- [x] Add typed roadmap data and services with two seeded roadmaps
- [x] Build the interactive Roadmaps timeline, grouping, key dates, and presentation mode
- [x] Add Roadmaps navigation and route metadata
- [x] Verify roadmap editing, zoom, regrouping, presentation, desktop, and mobile
- [x] Extend task and issued-task models, mock data, and task analytics services
- [x] Build portfolio Task Overview filters, KPIs, charts, table, and grouped Gantt
- [x] Build My Work acknowledgement trackers and grouped personal task register
- [x] Build My Timeline personal Gantt
- [x] Build reusable single/bulk Issue task workflow and all launch points
- [x] Complete route metadata audit and verify task workflows across desktop and mobile
- [x] Expand resource, generic-role, leave, skill, and assignment data
- [x] Build Resource Dashboard analytics
- [x] Build hierarchical Resource Assignments register and filters
- [x] Build 26-week Resource Allocation heat map and drag/reassign interactions
- [x] Build resource Scenario Planning impact modelling
- [x] Upgrade project Resources with booking, availability search, and staffing warnings
- [x] Add resource navigation, metadata, and responsive workflow verification

- [x] Add Benefits Management data model and seeded objectives, benefits, measures, records, and reviews
- [x] Build Benefits navigation and four Benefits pages
- [x] Build Benefits Register with saved views and validation warnings
- [x] Build Benefit Profile page with lifecycle, charts, records, reviews, and side-panel measurement capture
- [x] Add linked Benefits tabs to project and programme pages
- [x] Verify Benefits metadata, interactions, desktop and mobile layouts

- [x] Build the interactive Benefits Map with capability and outcome nodes, validation badges and workshop mode
- [x] Rebuild Realisation with the cumulative S-curve, measurement chasing, PMO validation queue and post-closure tracking
- [x] Build the Value Dashboard with portfolio return, forecasting accuracy and benefit performance
- [x] Add optimism-bias appraisal to business cases and request prioritisation, editable in Admin
- [x] Add benefit gate criteria, the project gate checklist and the benefits handover wizard at closure
- [x] Add benefit health as a project and programme health dimension and to the committee pack
- [x] Add Dependency management: model, register, map, sync agenda and roadmap connectors
- [x] Restore visible Dependency Map navigation and add immediate browser-local workshop edits across map and register
- [x] Extend RAID to RAIDD with the decision log, forum meeting mode and assumption log
- [x] Add Lessons Learned: project reviews, portfolio overview, improvement actions, matching at initiation and CSV import/export

- [x] Restructure the information architecture into eight sections with horizontal sub-page tabs
- [x] Rebuild the sidebar as a collapsible rail with flyouts, Favourites and Recent
- [x] Add breadcrumbs and redirect every legacy route to its new address
- [x] Add a settings service, shared formatters and a fourteen-section settings area

- [x] Consolidate Portfolio metric, chart, surface, status and table primitives
- [x] Align Portfolio, Delivery and Resources pages to the canonical design
- [x] Align Benefits and Governance pages to the canonical design
- [x] Align Home, Insights, detail workspaces and Settings to the canonical design
- [x] Verify representative pages in light/dark and desktop/mobile layouts

## Microsoft 365 connection (prototype)
- [x] Self-serve sign-up and setup wizard
- [x] Connect Microsoft 365 (admin / request approval), plan discovery and linking
- [x] Settings > Integrations: linked plans, pending changes, conflicts, sync log
- [x] Tasks tab Planner notes and Open in Planner link
- [ ] Real Microsoft connection (waits on app registration, test environment and IT approval)

## Sprints, forecasting and assurance (demo)
- [x] Phase 1: backlog, sprints, sprint board, close-sprint carry-over, audit events, closure days
- [x] Phase 2: burn-up, burndown, velocity, cumulative flow, recovery plan, CSV/table
- [x] Phase 3: forecast engine + tests against the brief's worked example, what-if, sprint verdict
- [x] Phase 4: declared vs evidenced, divergence alerts + justification, Assurance page, accuracy, stale evidence
- [x] Phase 5: benefits at-risk flag/view, measurement reminders
- [x] Phase 6: evidence-referenced highlight draft, exception variant, draft kept for audit
- [ ] Real backend (own Supabase, org security tests, nightly snapshots, Postgres forecasts, Claude drafting) — waiting on backend connection
