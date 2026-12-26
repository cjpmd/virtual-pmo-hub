// TanStack Query keys for every Supabase-backed service, in one place.
//
// Shape: ["org", orgId, <entity>, ...detail]. Everything tenant-scoped sits under the
// organisation, so switching organisation or signing out can drop one subtree, and a
// write can invalidate exactly the lists and details it affects.
//   queryClient.invalidateQueries({ queryKey: qk.org(orgId) })            -> all org data
//   queryClient.invalidateQueries({ queryKey: qk.projects.all(orgId) })   -> project lists + details
export const qk = {
  me: () => ["me"] as const,
  memberships: (userId: string) => ["me", userId, "memberships"] as const,
  /** Organisations the signed-in user may ask to join (work package 2.1). */
  joinable: (userId: string) => ["me", userId, "joinable"] as const,
  /** The NHS directory with what this person may see of it (GL-35). */
  nhsDirectory: (userId: string) => ["me", userId, "nhs-directory"] as const,
  /** Whether this person is an ORMO operator, and what they manage (GL-36). */
  nhsOperator: (userId: string) => ["me", userId, "nhs-operator"] as const,
  nhsMergerNotice: (orgId: string) => ["org", orgId, "nhs-merger-notice"] as const,

  org: (orgId: string) => ["org", orgId] as const,

  portfolios: {
    all: (orgId: string) => ["org", orgId, "portfolios"] as const,
    list: (orgId: string) => ["org", orgId, "portfolios", "list"] as const,
    names: (orgId: string) => ["org", orgId, "portfolios", "names"] as const,
    health: (orgId: string) => ["org", orgId, "portfolios", "health"] as const,
    overview: (orgId: string, portfolioId: string) =>
      ["org", orgId, "portfolios", "overview", portfolioId] as const,
    financials: (orgId: string, portfolioId: string) =>
      ["org", orgId, "portfolios", "financials", portfolioId] as const,
  },
  programmes: {
    all: (orgId: string) => ["org", orgId, "programmes"] as const,
    list: (orgId: string) => ["org", orgId, "programmes", "list"] as const,
    names: (orgId: string) => ["org", orgId, "programmes", "names"] as const,
    /** Every programme (archived too): id, name. Shared reference read for services. */
    refs: (orgId: string) => ["org", orgId, "programmes", "refs"] as const,
    /** Programme list without health (pickers and counts). */
    light: (orgId: string) => ["org", orgId, "programmes", "light"] as const,
    detail: (orgId: string, programmeId: string) =>
      ["org", orgId, "programmes", "detail", programmeId] as const,
    financials: (orgId: string, programmeId: string) =>
      ["org", orgId, "programmes", "financials", programmeId] as const,
  },
  projects: {
    all: (orgId: string) => ["org", orgId, "projects"] as const,
    list: (orgId: string) => ["org", orgId, "projects", "list"] as const,
    names: (orgId: string) => ["org", orgId, "projects", "names"] as const,
    /** Every visible project's reference columns (v_projects). Shared reference read. */
    refs: (orgId: string) => ["org", orgId, "projects", "refs"] as const,
    detail: (orgId: string, code: string) => ["org", orgId, "projects", "detail", code] as const,
    /** GL-31: how I see a project (member / shared) and who it's shared with. */
    sharing: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", "sharing", projectId] as const,
    shareTargets: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", "share-targets", projectId] as const,
    sharedWithMe: (orgId: string) => ["org", orgId, "projects", "shared-with-me"] as const,
    milestones: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "milestones"] as const,
    raid: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "raid"] as const,
    forecastHistory: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "forecast-history"] as const,
    statusReports: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "status-reports"] as const,
    gateTicks: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "gate-ticks"] as const,
    tierHistory: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "tier-history"] as const,
    collections: (orgId: string) => ["org", orgId, "projects", "collections"] as const,
    assurance: (orgId: string) => ["org", orgId, "projects", "assurance"] as const,
    projectAssurance: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", "assurance", projectId] as const,
    overview: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "overview"] as const,
    allTasks: (orgId: string) => ["org", orgId, "projects", "all-tasks"] as const,
    /** Sprint delivery: backlog, sprints, commitments and delivery settings (3.2). */
    delivery: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "delivery"] as const,
    /** Sprint reports and forecast (3.3); every key starts with this prefix. */
    sprintReports: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "sprint-reports"] as const,
    tasks: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "tasks"] as const,
    financials: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "financials"] as const,
    /** Project-level financials for a programme or portfolio breakdown. */
    financialsList: (orgId: string, scope: string) =>
      ["org", orgId, "projects", "financials-list", scope] as const,
    /** Change requests already turned into a baseline. */
    baselinedChanges: (orgId: string) => ["org", orgId, "projects", "baselined-changes"] as const,
    canEdit: (orgId: string, projectId: string) =>
      ["org", orgId, "projects", projectId, "can-edit"] as const,
  },
  benefits: {
    all: (orgId: string) => ["org", orgId, "benefits"] as const,
    list: (orgId: string) => ["org", orgId, "benefits", "list"] as const,
    /** Under benefits: pathway writes change benefit readiness, and benefit writes change the pathway. */
    pathway: (orgId: string) => ["org", orgId, "benefits", "pathway"] as const,
    /** Under benefits, so measurement and benefit writes refresh the notification feed. */
    measurementsDue: (orgId: string, ownerId: string) =>
      ["org", orgId, "benefits", "measurements-due", ownerId] as const,
  },
  dependencies: (orgId: string) => ["org", orgId, "projects", "dependencies"] as const,
  roadmaps: (orgId: string) => ["org", orgId, "projects", "roadmaps"] as const,
  governance: (orgId: string) => ["org", orgId, "governance"] as const,
  /** Forums, members and meetings. Under governance, so decision writes refresh their counts. */
  forums: (orgId: string) => ["org", orgId, "governance", "forums"] as const,
  /** Report builder (reports, templates, block data, selection, narratives). */
  reports: {
    all: (orgId: string) => ["org", orgId, "reports"] as const,
    list: (orgId: string) => ["org", orgId, "reports", "list"] as const,
    detail: (orgId: string, id: string) => ["org", orgId, "reports", "detail", id] as const,
    /** Live data for one report or preview (context, blocks, metrics), keyed by input. */
    live: (orgId: string, inputKey: string) => ["org", orgId, "reports", "live", inputKey] as const,
    inclusions: (orgId: string, id: string) => ["org", orgId, "reports", "inclusions", id] as const,
    narratives: (orgId: string, id: string) => ["org", orgId, "reports", "narratives", id] as const,
    events: (orgId: string, id: string) => ["org", orgId, "reports", "events", id] as const,
    snapshots: (orgId: string, id: string) => ["org", orgId, "reports", "snapshots", id] as const,
    templates: (orgId: string) => ["org", orgId, "reports", "templates"] as const,
    config: (orgId: string) => ["org", orgId, "reports", "config"] as const,
  },
  /** Saved views for one board (saved_views, by board_key). */
  savedViews: (orgId: string, boardKey: string) => ["org", orgId, "saved-views", boardKey] as const,
  dashboards: (orgId: string) => ["org", orgId, "dashboards"] as const,
  programmeNote: (orgId: string, programmeId: string) =>
    ["org", orgId, "programme-note", programmeId] as const,
  dependencyLayout: (orgId: string) => ["org", orgId, "dependency-layout"] as const,
  lessons: (orgId: string) => ["org", orgId, "lessons"] as const,
  peopleWithoutAccess: (orgId: string, projectId: string) =>
    ["org", orgId, "projects", "people-without-access", projectId] as const,
  issuedTasks: (orgId: string) => ["org", orgId, "projects", "issued-tasks"] as const,
  /** GL-9: ids of the sample records (projects, registers), for the Sample chip. */
  sampleIds: (orgId: string) => ["org", orgId, "sample-ids"] as const,
  orgRaid: (orgId: string) => ["org", orgId, "projects", "org-raid"] as const,
  requests: (orgId: string) => ["org", orgId, "requests"] as const,
  resources: {
    // Under projects: bookings and teams change with project writes (and vice versa).
    planning: (orgId: string) => ["org", orgId, "projects", "resource-planning"] as const,
    list: (orgId: string) => ["org", orgId, "resources", "list"] as const,
    /** GL-30: Resources › People (with and without a login). */
    directory: (orgId: string) => ["org", orgId, "resources", "directory"] as const,
    mine: (orgId: string, userId: string) => ["org", orgId, "resources", "mine", userId] as const,
  },
  /** Month-end close; under projects, because closing moves every project's cut-off. */
  financialPeriods: (orgId: string) => ["org", orgId, "projects", "financial-periods"] as const,
  lookups: (orgId: string, listKey: string) => ["org", orgId, "lookups", listKey] as const,
  settings: (orgId: string) => ["org", orgId, "settings"] as const,
  /** NHS-0: governance roles list and holders; under settings so a settings reload refreshes them. */
  governanceRoles: (orgId: string) => ["org", orgId, "settings", "governance-roles"] as const,
  /** NHS-1 part 4: the register matrix and the re-scoring candidates. */
  registerMatrix: (orgId: string) => ["org", orgId, "settings", "register-matrix"] as const,
  /** NHS-1: board assurance (strategic risk register and its children). */
  strategicRisks: {
    all: (orgId: string) => ["org", orgId, "strategic-risks"] as const,
    list: (orgId: string) => ["org", orgId, "strategic-risks", "list"] as const,
    options: (orgId: string) => ["org", orgId, "strategic-risks", "options"] as const,
    detail: (orgId: string, id: string) => ["org", orgId, "strategic-risks", "detail", id] as const,
    linkable: (orgId: string) => ["org", orgId, "strategic-risks", "linkable"] as const,
  },
  /** NHS-3: impact assessments (register, one target's assessment, template, gaps). */
  impactAssessments: {
    all: (orgId: string) => ["org", orgId, "impact-assessments"] as const,
    register: (orgId: string) => ["org", orgId, "impact-assessments", "register"] as const,
    target: (orgId: string, entityType: string, entityId: string) =>
      ["org", orgId, "impact-assessments", "target", entityType, entityId] as const,
    template: (orgId: string) => ["org", orgId, "impact-assessments", "template"] as const,
    gaps: (orgId: string) => ["org", orgId, "impact-assessments", "gaps"] as const,
  },
  /** NHS-6: clinical safety (a project's settings, hazards, documents; the register and gaps). */
  clinicalSafety: {
    all: (orgId: string) => ["org", orgId, "clinical-safety"] as const,
    project: (orgId: string, projectId: string) =>
      ["org", orgId, "clinical-safety", "project", projectId] as const,
    history: (orgId: string, hazardId: string) =>
      ["org", orgId, "clinical-safety", "history", hazardId] as const,
    register: (orgId: string) => ["org", orgId, "clinical-safety", "register"] as const,
    gaps: (orgId: string) => ["org", orgId, "clinical-safety", "gaps"] as const,
    matrices: (orgId: string, key: string) =>
      ["org", orgId, "clinical-safety", "matrices", key] as const,
  },
  /** NHS-4: efficiency / savings schemes (CIP), their values, targets, settings and summaries. */
  efficiency: {
    all: (orgId: string) => ["org", orgId, "efficiency"] as const,
    schemes: (orgId: string) => ["org", orgId, "efficiency", "schemes"] as const,
    scheme: (orgId: string, schemeId: string) =>
      ["org", orgId, "efficiency", "scheme", schemeId] as const,
    options: (orgId: string) => ["org", orgId, "efficiency", "options"] as const,
    values: (orgId: string, schemeId: string) =>
      ["org", orgId, "efficiency", "values", schemeId] as const,
    targets: (orgId: string) => ["org", orgId, "efficiency", "targets"] as const,
    settings: (orgId: string) => ["org", orgId, "efficiency", "settings"] as const,
    summary: (orgId: string, year: number | null, workspaceId: string | null) =>
      ["org", orgId, "efficiency", "summary", year, workspaceId] as const,
    atRisk: (orgId: string) => ["org", orgId, "efficiency", "at-risk"] as const,
  },
  /** NHS-1 part 3: a programme's assurance ratings (history and the latest). */
  programmeAssurance: (orgId: string, programmeId: string) =>
    ["org", orgId, "programme-assurance", programmeId] as const,
  /** GL-5: whether the organisation is writable, and the subscription row for its banner. */
  access: {
    all: (orgId: string) => ["org", orgId, "access"] as const,
    writable: (orgId: string) => ["org", orgId, "access", "writable"] as const,
    subscription: (orgId: string) => ["org", orgId, "access", "subscription"] as const,
    deletion: (orgId: string) => ["org", orgId, "access", "deletion"] as const,
  },
  integrations: (orgId: string) => ["org", orgId, "integrations"] as const,
  /** Planner import: the signed-in person's Microsoft account, their plans, and plan links. */
  planner: {
    account: (orgId: string) => ["org", orgId, "planner", "account"] as const,
    plans: (orgId: string) => ["org", orgId, "planner", "plans"] as const,
    links: (orgId: string) => ["org", orgId, "planner", "links"] as const,
    settings: (orgId: string) => ["org", orgId, "planner", "settings"] as const,
    project: (orgId: string, projectId: string) =>
      ["org", orgId, "planner", "links", projectId] as const,
  },
  favourites: (orgId: string) => ["org", orgId, "favourites"] as const,
  /** GL-13: the signed-in user's notifications, and their personal notification settings. */
  notifications: (orgId: string) => ["org", orgId, "notifications"] as const,
  notificationPreferences: (userId: string) =>
    ["user", userId, "notification-preferences"] as const,
  workspaceRoles: (orgId: string) => ["org", orgId, "workspace-roles"] as const,
  workspaces: {
    all: (orgId: string) => ["org", orgId, "workspaces"] as const,
    members: (orgId: string, workspaceId: string) =>
      ["org", orgId, "workspaces", "members", workspaceId] as const,
  },
  /** Members, seats, invitations and join requests (work package 2.1). */
  members: {
    all: (orgId: string) => ["org", orgId, "members"] as const,
    list: (orgId: string) => ["org", orgId, "members", "list"] as const,
    seats: (orgId: string) => ["org", orgId, "members", "seats"] as const,
    invites: (orgId: string) => ["org", orgId, "members", "invites"] as const,
    joinSettings: (orgId: string) => ["org", orgId, "members", "join-settings"] as const,
    joinRequests: (orgId: string) => ["org", orgId, "members", "join-requests"] as const,
    /** GL-24 / GL-28: session rules and two-step setting (members read; admins change). */
    sessionSettings: (orgId: string) => ["org", orgId, "members", "session-settings"] as const,
    /** GL-29: two-step status and last sign-in per member (admins). */
    security: (orgId: string) => ["org", orgId, "members", "security"] as const,
    /** GL-29: sign-in history (admins). */
    signInEvents: (orgId: string, from: string, to: string) =>
      ["org", orgId, "members", "sign-in-events", from, to] as const,
  },
  phases: (orgId: string) => ["org", orgId, "phases"] as const,
  /** When stored health was last refreshed (max computed_at). */
  healthComputedAt: (orgId: string) => ["org", orgId, "health-computed-at"] as const,
} as const;
