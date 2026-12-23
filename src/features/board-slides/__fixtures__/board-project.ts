// A made-up project with something in every section, for the Project Board deck's tests and for
// producing a sample deck. Records are partial: only what the deck reads.
import type { Health } from "@/data/types";
import type { BoardDeckData, BoardDeckOptions } from "../board-deck";
import type { ProjectInput } from "../model";

const as = <T>(value: unknown) => value as T;
const uk = (iso: string) => iso.split("-").reverse().join("/");

export const options: BoardDeckOptions = {
  title: "Customer Portal Replacement",
  forumName: "Digital Project Board",
  orgName: "Northbridge Council (sample data)",
  meetingDate: "2027-01-14",
  today: "2027-01-07",
  logo: null,
  appUrl: "https://pmo.example.com",
  rolesOnly: false,
  currency: "£",
  money: (v) => {
    const n = Math.abs(v);
    const body =
      n >= 1e6 ? `${(n / 1e6).toFixed(2)}m` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : `${n}`;
    return `${v < 0 ? "-" : ""}£${body}`;
  },
};

const ms = (
  title: string,
  phaseName: string,
  baselineDate: string,
  forecastDate: string,
  actualDate: string | null,
  slipBand: string,
) => ({
  id: title,
  title,
  type: "delivery",
  phaseName,
  baselineDate,
  forecastDate,
  actualDate,
  slipBand,
  slipDays: Math.round(
    (Date.parse(actualDate ?? forecastDate) - Date.parse(baselineDate)) / 86_400_000,
  ),
});

const milestones = [
  ms(
    "Business case approved",
    "Phase 1 - Initiate",
    "2026-07-10",
    "2026-07-10",
    "2026-07-08",
    "on_time",
  ),
  ms(
    "Supplier contract signed",
    "Phase 2 - Procure",
    "2026-09-04",
    "2026-09-04",
    "2026-09-15",
    "minor",
  ),
  ms("Design signed off", "Phase 3 - Design", "2026-10-30", "2026-10-30", "2026-10-29", "on_time"),
  ms(
    "Identity integration live in test",
    "Phase 4 - Build & test",
    "2026-12-18",
    "2027-01-20",
    null,
    "severe",
  ),
  ms(
    "Pilot with two services",
    "Phase 4 - Build & test",
    "2027-02-08",
    "2027-02-22",
    null,
    "minor",
  ),
  ms("Go-live decision", "Phase 5 - Deploy", "2027-03-15", "2027-03-29", null, "minor"),
  ms("Public launch", "Phase 5 - Deploy", "2027-04-12", "2027-04-26", null, "minor"),
  ms("Old portal switched off", "Phase 6 - Close", "2027-06-30", "2027-06-30", null, "on_time"),
  ms("Post-project review", "Phase 6 - Close", "2027-07-30", "2027-07-30", null, "on_time"),
];

const health = (o: Health, s: Health, f: Health, e: Health, i: Health, b: Health) => ({
  overall: o,
  schedule: s,
  financial: f,
  effort: e,
  issue: i,
  benefit: b,
});
const G = "On Track" as const,
  A = "At Risk" as const,
  R = "Off Track" as const,
  N = "Not Set" as const;

const openRaid = [
  [
    "r1",
    "risk",
    "Identity provider can't support single sign-on for partner organisations",
    20,
    null,
  ],
  ["r2", "risk", "Service teams can't release staff for user testing in February", 12, null],
  ["r3", "risk", "Data quality in the old portal delays migration", 12, null],
  ["r4", "risk", "Supplier's lead developer leaves before launch", 8, null],
  ["r5", "risk", "Residents don't adopt the new sign-in", 6, null],
  ["i1", "issue", "Test environment is unavailable two days a week", null, "high"],
  ["i2", "issue", "Accessibility audit found 14 failures on payment pages", null, "medium"],
  ["i3", "issue", "Welsh translations are behind schedule", null, "low"],
].map(([id, kind, title, score, severity]) => ({
  id,
  kind,
  title,
  score,
  severity,
  ref: id,
  reviewDate: null,
  createdAt: "2026-11-01",
  updatedAt: "2026-12-20",
}));

const PI: Record<string, [number, number]> = {
  r1: [4, 5],
  r2: [3, 4],
  r3: [4, 3],
  r4: [2, 4],
  r5: [3, 2],
};
const DESCRIPTION: Record<string, string> = {
  r1: "Proof of concept with the provider by 20 January; fall back to one-time codes for partners",
  r2: "Agree a testing rota with heads of service; backfill for benefits team",
  r3: "Cleanse in three passes, with a dry run on 25 January",
  r4: "Second developer now shadowing",
  r5: "Assisted digital support in libraries for the first six weeks",
  i1: "Supplier to move the test environment to dedicated hosting",
  i2: "11 of 14 fixed; re-test booked",
  i3: "Second translator engaged",
};
const OWNER: Record<string, string> = {
  r1: "p2",
  r2: "p1",
  r3: "p4",
  r4: "p3",
  r5: "p5",
  i1: "p3",
  i2: "p5",
  i3: "p5",
};

const task = (
  title: string,
  bucket: string,
  start: string,
  finish: string,
  percentComplete: number,
  who: string,
) => ({
  id: title,
  ref: "",
  title,
  bucket,
  start: uk(start),
  finish: uk(finish),
  percentComplete,
  assignees: [who],
  status: percentComplete >= 100 ? "done" : percentComplete ? "in_progress" : "not_started",
  priority: "Medium",
  isMilestone: false,
  checklistCount: 0,
  dependencies: [],
  checklistItems: [],
  attachments: [],
  updatedAt: null,
});

const tasks = [
  task(
    "Procurement and contract",
    "Initiate and procure",
    "2026-06-15",
    "2026-09-15",
    100,
    "Alex Morgan",
  ),
  task(
    "Discovery with service teams",
    "Initiate and procure",
    "2026-07-01",
    "2026-08-28",
    100,
    "Priya Shah",
  ),
  task("User research", "Design", "2026-08-10", "2026-09-30", 100, "Priya Shah"),
  task("Service designs", "Design", "2026-09-15", "2026-10-29", 100, "Priya Shah"),
  task("Security design", "Design", "2026-09-28", "2026-10-23", 100, "Sam Taylor"),
  task("Portal foundations", "Build", "2026-10-19", "2026-12-11", 100, "Jordan Ellis"),
  task("Identity integration", "Build", "2026-11-02", "2026-12-18", 70, "Jordan Ellis"),
  task("Payments", "Build", "2026-11-16", "2027-01-29", 55, "Jordan Ellis"),
  task("Case tracking", "Build", "2026-12-07", "2027-02-12", 25, "Jordan Ellis"),
  task("Data cleanse", "Data migration", "2026-11-23", "2027-01-22", 60, "Robin Hayes"),
  task("Migration dry runs", "Data migration", "2027-01-25", "2027-03-05", 0, "Robin Hayes"),
  task("Accessibility testing", "Test", "2026-12-01", "2026-12-23", 80, "Callum Ross"),
  task("Pilot", "Test", "2027-02-22", "2027-03-26", 0, "Callum Ross"),
  task("Penetration test", "Test", "2027-03-01", "2027-03-12", 0, "Sam Taylor"),
  task(
    "Communications and training",
    "Launch and close",
    "2027-02-01",
    "2027-04-23",
    0,
    "Priya Shah",
  ),
  task("Launch", "Launch and close", "2027-04-19", "2027-04-30", 0, "Alex Morgan"),
  task("Switch off old portal", "Launch and close", "2027-05-10", "2027-06-30", 0, "Sam Taylor"),
];

const person = (id: string, name: string, jobTitle: string) => ({
  id,
  name,
  jobTitle,
  contractedHoursPerWeek: 37.5,
  bauPercentage: 0,
  leave: [],
  skills: [],
  team: "Digital",
  hasLogin: true,
});
const book = (
  id: string,
  resourceId: string,
  role: string,
  start: string,
  end: string,
  hoursPerWeek: number,
  projectId = "p",
) => ({
  id,
  resourceId,
  projectId,
  role,
  start: uk(start),
  end: uk(end),
  hoursPerWeek,
  resourceType: resourceId === "g1" ? "Generic" : "Person",
  bookingType: "Hard",
});

const month = (i: number) => {
  const k = 2026 * 12 + 6 + i;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}-01`;
};
const COST: Array<[string, number[], number[], number[]]> = [
  [
    "Supplier build",
    [0, 0, 40, 60, 60, 60, 60, 50, 40, 30, 0, 0],
    [0, 0, 30, 62, 66, 64],
    [60, 56, 46, 36, 0, 0],
  ],
  ["Licences", [0, 0, 30, 0, 0, 0, 40, 0, 0, 0, 30, 0], [0, 0, 34, 0, 0, 0], [78, 0, 0, 0, 34, 0]],
  [
    "Internal staff",
    [18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 10, 6],
    [16, 17, 18, 18, 19, 18],
    [18, 18, 18, 18, 10, 6],
  ],
  [
    "Security testing",
    [0, 0, 0, 0, 0, 0, 0, 0, 24, 0, 0, 0],
    [0, 0, 0, 0, 0, 0],
    [0, 0, 22, 0, 0, 0],
  ],
  [
    "Training and communications",
    [0, 0, 0, 0, 0, 0, 0, 6, 8, 10, 0, 0],
    [0, 0, 0, 0, 0, 0],
    [0, 6, 8, 8, 0, 0],
  ],
];
const values = COST.flatMap(([name, budget, actual, forecast]) => [
  ...budget.map((v, i) => ({
    costLineId: name,
    periodMonth: month(i),
    kind: "budget",
    amount: v * 1000,
  })),
  ...actual.map((v, i) => ({
    costLineId: name,
    periodMonth: month(i),
    kind: "actual",
    amount: v * 1000,
  })),
  ...forecast.map((v, i) => ({
    costLineId: name,
    periodMonth: month(i + 6),
    kind: "forecast",
    amount: v * 1000,
  })),
]).filter((v) => v.amount);
const sum = (kind: string) =>
  values.filter((v) => v.kind === kind).reduce((n, v) => n + v.amount, 0);

const dependency = (
  id: string,
  description: string,
  giverLabel: string,
  receiverLabel: string,
  requiredBy: string,
  h: Health,
  acceptance = "Confirmed",
) => ({
  id,
  reference: id.toUpperCase(),
  description,
  giverLabel,
  receiverLabel,
  requiredBy,
  health: h,
  acceptance,
  validation: "Confirmed",
});

const benefit = (
  title: string,
  owner: string,
  classification: string,
  planned: number,
  realised: number,
  h: Health,
  share: number,
  overdue = false,
) => ({
  id: title,
  title,
  owner,
  classification,
  type: "Benefit",
  plannedTotalValue: planned,
  enablingProjects: [
    { projectId: "p", attribution: share },
    ...(share < 100 ? [{ projectId: "q", attribution: 100 - share }] : []),
  ],
  realisation: { realised, health: h, measurementOverdue: overdue },
});

const lesson = (
  type: string,
  summary: string,
  recommendation: string,
  date: string,
  actions: Array<[string, string, string, string]> = [],
) => ({
  id: summary,
  type,
  summary,
  recommendation,
  date,
  status: "Identified",
  actions: actions.map(([description, owner, dueDate, status]) => ({
    description,
    owner,
    dueDate,
    status,
  })),
});

export const project: ProjectInput = {
  id: "p",
  code: "PRJ-014",
  name: "Customer Portal Replacement",
  programmeId: "g",
  programmeName: "Digital Services",
  phaseName: "Phase 4 - Build & test",
  phaseIndex: 4,
  phaseCount: 6,
  managerName: "Alex Morgan",
  state: "Active",
  startDate: "2026-06-15",
  finishDate: "2027-06-30",
  forecastFinishDate: "2027-07-14",
  baselineFinishDate: "2027-06-30",
  overall: A,
  dimensions: { schedule: A, financial: A, effort: A, issue: R, benefit: G },
  milestones: milestones.map(({ title, baselineDate, forecastDate, actualDate, slipBand }) => ({
    title,
    baselineDate,
    forecastDate,
    actualDate,
    slipBand,
  })),
  report: {
    reportingDate: "2027-01-06",
    summary:
      "Build is progressing but identity integration is a month late, which moves the pilot and launch by two weeks.",
    done: "Portal foundations accepted. Payments working end to end in test.",
    next: "Finish identity integration. Data migration dry run.",
  },
  decisions: [],
  risks: [
    {
      title: "Identity provider can't support single sign-on for partner organisations",
      score: 20,
      kind: "risk",
    },
    { title: "Test environment is unavailable two days a week", score: null, kind: "issue" },
    { title: "x", score: 1, kind: "risk" },
  ],
};

export const data: BoardDeckData = {
  today: "2027-01-07",
  overview: as({
    today: "2027-01-07",
    milestones,
    openRaid,
    riskBands: [
      { label: "Critical", minScore: 15 },
      { label: "High", minScore: 8 },
      { label: "Medium", minScore: 4 },
      { label: "Low", minScore: 1 },
    ],
    healthMonths: [
      ["2026-08", health(G, G, G, G, G, N)],
      ["2026-09", health(G, A, G, G, G, G)],
      ["2026-10", health(G, G, G, G, A, G)],
      ["2026-11", health(G, G, G, A, A, G)],
      ["2026-12", health(A, A, A, A, A, G)],
      ["2027-01", health(A, A, A, A, R, G)],
    ].map(([m, evidenced]) => ({ month: m, evidenced })),
    latestReport: {
      reportingDate: "2027-01-06",
      decisionsNeeded: "",
      decisions: [],
      comments:
        "Build is progressing but identity integration is a month late, which moves the pilot and launch by two weeks.",
      accomplished:
        "- Portal foundations accepted by the technical design authority\n- Payments working end to end in the test environment\n- 11 of 14 accessibility failures fixed\n- Data cleanse 60% complete, with council tax records finished",
      planned:
        "- Finish identity integration and prove partner sign-on\n- First data migration dry run on 25 January\n- Agree the testing rota with heads of service\n- Confirm pilot services and dates",
    },
  }),
  tasks: as(tasks),
  raid: as({
    risks: openRaid
      .filter((x) => x.kind === "risk")
      .map((x) => ({
        ...x,
        probability: PI[x.id as string]?.[0],
        impact: PI[x.id as string]?.[1],
        status: "Open",
        response: "Reduce",
        description: DESCRIPTION[x.id as string],
        ownerId: OWNER[x.id as string],
        reviewDate: "2027-01-20",
      })),
    issues: openRaid
      .filter((x) => x.kind === "issue")
      .map((x) => ({
        ...x,
        status: "Open",
        description: DESCRIPTION[x.id as string],
        ownerId: OWNER[x.id as string],
        dueDate: "2027-01-29",
      })),
  }),
  people: new Map([
    ["p1", "Alex Morgan"],
    ["p2", "Sam Taylor"],
    ["p3", "Jordan Ellis"],
    ["p4", "Robin Hayes"],
    ["p5", "Callum Ross"],
  ]),
  decisions: as([
    {
      id: "d1",
      reference: "DEC-031",
      title: "Move the public launch from 12 to 26 April",
      context:
        "Identity integration is a month late. Keeping the April date would mean piloting with one service instead of two.",
      options: [
        {
          title: "Move launch to 26 April",
          pros: ["Full two-service pilot"],
          cons: ["Two more weeks on the old portal"],
        },
        {
          title: "Keep 12 April with a smaller pilot",
          pros: ["No delay"],
          cons: ["Less evidence for the go-live decision"],
        },
      ],
      neededBy: "2027-01-14",
      overdue: false,
      forum: "Digital Project Board",
      decisionMaker: "",
      impactSummary: "Time, cost",
      status: "Pending",
      actions: [],
    },
    {
      id: "d2",
      reference: "DEC-032",
      title: "Fund 3,000 more partner licences",
      context:
        "Partner organisations were left out of the original count. The extra cost is not in the approved budget.",
      options: [
        {
          title: "Approve £42k from contingency",
          pros: ["Partners included at launch"],
          cons: ["Uses most of the contingency"],
        },
        {
          title: "Launch partners in phase two",
          pros: ["Stays in budget"],
          cons: ["Partners keep the old portal until autumn"],
        },
      ],
      neededBy: "2027-01-22",
      overdue: false,
      forum: "Digital Project Board",
      decisionMaker: "",
      impactSummary: "Cost, benefits",
      status: "Pending",
      actions: [],
    },
    {
      id: "d0",
      reference: "DEC-027",
      title: "Use the corporate payment provider",
      status: "Made",
      options: [],
      neededBy: "2026-11-01",
      actions: [
        {
          description: "Sign the payment provider change note",
          owner: "Sam Taylor",
          dueDate: "2027-01-05",
          status: "Open",
        },
      ],
    },
  ]),
  changes: as([
    {
      ref: "CHG-009",
      title: "Add 3,000 partner licences",
      type: "Cost",
      costImpact: 42000,
      scheduleImpactDays: 0,
      status: "Proposed",
      requestedBy: "Priya Shah",
    },
    {
      ref: "CHG-008",
      title: "Two-week extension to pilot and launch",
      type: "Schedule",
      costImpact: 12000,
      scheduleImpactDays: 14,
      status: "Proposed",
      requestedBy: "Alex Morgan",
    },
    {
      ref: "CHG-006",
      title: "Add school admissions to the first release",
      type: "Scope",
      costImpact: 18000,
      scheduleImpactDays: 0,
      status: "Approved",
      requestedBy: "Callum Ross",
    },
    {
      ref: "CHG-004",
      title: "Bring penetration test in-house",
      type: "Cost",
      costImpact: -2000,
      scheduleImpactDays: 0,
      status: "Approved",
      requestedBy: "Sam Taylor",
    },
    {
      ref: "CHG-003",
      title: "Mobile app for launch",
      type: "Scope",
      costImpact: 95000,
      scheduleImpactDays: 60,
      status: "Rejected",
      requestedBy: "Priya Shah",
    },
  ]),
  resources: as({
    people: [
      person("p1", "Alex Morgan", "Project manager"),
      person("p2", "Sam Taylor", "Security architect"),
      person("p3", "Jordan Ellis", "Lead developer"),
      person("p4", "Robin Hayes", "Data analyst"),
      person("p5", "Callum Ross", "Test manager"),
      person("p6", "Priya Shah", "Service designer"),
      person("p7", "Morgan Reid", "Director"),
    ],
    generics: [
      {
        id: "g1",
        name: "Integration developer",
        role: "Integration developer",
        needsStaffing: true,
      },
    ],
    team: [
      { id: "t1", projectId: "p", personId: "p1", role: "Project Manager" },
      { id: "t2", projectId: "p", personId: "p7", role: "Sponsor" },
    ],
    assignments: [
      book("1", "p1", "", "2026-06-15", "2027-07-30", 30),
      book("2", "p2", "Security architect", "2026-09-28", "2027-03-31", 10),
      book("3", "p3", "Lead developer", "2026-10-01", "2027-04-30", 37.5),
      book("3b", "p3", "Support", "2027-01-04", "2027-02-26", 7.5, "q"),
      book("4", "p4", "Data analyst", "2026-11-23", "2027-03-05", 22.5),
      book("5", "p5", "Test manager", "2026-12-01", "2027-04-30", 25),
      book("6", "p6", "Service designer", "2026-07-01", "2027-04-30", 18),
      book("7", "g1", "Integration developer", "2027-01-18", "2027-03-31", 37.5),
    ],
    projects: [],
    programmes: [],
    tasks: new Map(),
  }),
  dependencies: as({
    weDependOn: [
      dependency(
        "dep-11",
        "Partner single sign-on enabled in the identity platform",
        "Identity Platform Upgrade",
        "Customer Portal Replacement",
        "2027-01-20",
        R,
      ),
      dependency(
        "dep-12",
        "Firewall changes for the payment gateway",
        "Network Refresh",
        "Customer Portal Replacement",
        "2027-02-05",
        A,
        "Awaiting giver",
      ),
      dependency(
        "dep-14",
        "Contact centre telephony links to case tracking",
        "Contact Centre Programme",
        "Customer Portal Replacement",
        "2027-03-12",
        G,
      ),
    ],
    dependsOnUs: [
      dependency(
        "dep-15",
        "Customer record API available for the CRM team",
        "Customer Portal Replacement",
        "CRM Consolidation",
        "2027-02-26",
        G,
      ),
      dependency(
        "dep-16",
        "Old portal switched off before the hosting contract ends",
        "Customer Portal Replacement",
        "Data Centre Exit",
        "2027-06-30",
        G,
      ),
    ],
  }),
  financials: as({
    summary: {
      hasBaseline: true,
      budget: 744000,
      actualsThrough: "2026-12-01",
      actualToDate: sum("actual"),
      forecastRemaining: sum("forecast"),
      eac: sum("actual") + sum("forecast"),
      budgetPhased: sum("budget"),
    },
    lines: COST.map(([name]) => ({ id: name, name })),
    values,
    baselines: [],
    imports: [],
    closedMonths: [],
  }),
  benefits: as([
    benefit("Fewer calls to the contact centre", "Morgan Reid", "Cash-releasing", 420000, 0, G, 60),
    benefit(
      "Old portal hosting and support costs end",
      "Sam Taylor",
      "Cash-releasing",
      180000,
      0,
      G,
      100,
    ),
    benefit(
      "Staff time saved on manual case updates",
      "Callum Ross",
      "Non-cash-releasing",
      260000,
      26000,
      A,
      100,
      true,
    ),
    benefit("Residents can track requests online", "Priya Shah", "Qualitative", 0, 0, G, 100),
  ]),
  lessons: as([
    lesson(
      "Problem",
      "Partner organisations were missed when licences were counted",
      "Check partner and agency users before any licence purchase",
      uk("2026-12-15"),
      [["Add partner users to the licence checklist", "Sam Taylor", "2027-01-29", "Open"]],
    ),
    lesson(
      "Success",
      "Testing designs with residents before build cut rework",
      "Hold two rounds of resident testing before design sign-off",
      uk("2026-11-02"),
      [["Add resident testing to the design template", "Priya Shah", "2026-12-11", "Done"]],
    ),
    lesson(
      "Problem",
      "Sharing one test environment between suppliers caused lost days",
      "Give each supplier its own test environment in the contract",
      uk("2026-12-04"),
      [["Agree contract wording with procurement", "Alex Morgan", "2027-02-12", "In progress"]],
    ),
    lesson(
      "Success",
      "Weekly show-and-tells kept service teams engaged",
      "Keep them through pilot and launch",
      uk("2026-10-20"),
    ),
  ]),
  sprints: as({
    unit: "points",
    goal: "Partner sign-on",
    forecast: {
      forecast: {
        doneNow: 168,
        scopeNow: 340,
        velocity: 27,
        requiredVelocity: 34,
        forecastFinishDate: "2027-04-19",
        baselineEndDate: "2027-04-05",
        daysVsBaseline: 14,
        evidencedRag: "Amber",
      },
      burnup: Array.from({ length: 15 }, (_, i) => {
        const done = [0, 20, 44, 72, 100, 122, 141, 168][i];
        return {
          period: i,
          date: new Date(Date.UTC(2026, 9, 5) + i * 14 * 86_400_000).toISOString().slice(0, 10),
          planned: Math.min(320, i * 25),
          ...(i < 8 && { scope: [320, 320, 320, 326, 326, 334, 340, 340][i], done }),
          ...(i >= 7 && { forecast: Math.min(340, 168 + (i - 7) * 27) }),
        };
      }),
    },
    burndown: {
      sprintId: "s8",
      name: "Sprint 8",
      start: "2027-01-04",
      end: "2027-01-15",
      committed: 30,
      remaining: 24,
      rows: ["04", "05", "06", "07", "08", "11", "12", "13", "14", "15"].map((d, i) => ({
        day: `2027-01-${d}`,
        ideal: 30 - (30 / 9) * i,
        ...(i < 4 && { remaining: [30, 30, 27, 24][i] }),
      })),
      forecast: { rate: 2, daysLeft: 6, projectedRemaining: 12, landDate: null, willLand: false },
    },
    velocity: [
      [20, 20],
      [26, 24],
      [28, 28],
      [28, 28],
      [30, 22],
      [28, 19],
      [30, 27],
    ].map(([committed, completed], i) => ({
      sprintId: `s${i}`,
      name: `Sprint ${i + 1}`,
      start: "",
      committed,
      completed,
      added: i === 6 ? 4 : 0,
      removed: 0,
      sayDo: (completed as number) / (committed as number),
      average: i === 6 ? 22.7 : 24,
    })),
    blocked: [
      {
        id: "b1",
        title: "Partner single sign-on configuration",
        since: "2026-12-14",
        workingDays: 14,
      },
      { id: "b2", title: "Payment refund notifications", since: "2026-12-17", workingDays: 11 },
    ],
  }),
};
