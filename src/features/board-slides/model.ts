// Board slides: the view models behind Governance › Board slides and the project page's
// one-page summary (Slides). Pure functions only: the data comes in already loaded through
// src/services (stored health from the database views, never worked out here), and
// render-pptx.ts draws whatever these functions return.
//
// Layouts adapt to how much there is to show:
//   - Portfolio: one roadmap row per project up to PORTFOLIO_PROJECT_ROWS, otherwise one row
//     per programme plus an exceptions line (amber and red projects).
//   - Programme: project cards up to PROGRAMME_CARD_LIMIT projects, otherwise a compact table
//     that continues onto further slides, PROGRAMME_TABLE_ROWS rows a slide.
//   - Project: a milestone table up to PROJECT_TABLE_MILESTONES milestones, otherwise a timeline.
// Every summary slide has a decisions band, which reads "None this period" when empty.
import type { Health } from "@/data/types";

export const PORTFOLIO_PROJECT_ROWS = 8;
export const PORTFOLIO_PROGRAMME_ROWS = 8;
export const PROGRAMME_CARD_LIMIT = 3;
export const PROGRAMME_TABLE_ROWS = 8;
export const PROJECT_TABLE_MILESTONES = 4;
export const PROJECT_TIMELINE_POINTS = 6;
export const HEADLINE_MAX = 170;

export type Rag = "green" | "amber" | "red" | "none";

export interface StatusMark {
  rag: Rag;
  /** "Green", "Amber", "Red" or "Not set". */
  label: string;
}

export const statusOf = (health: Health | null | undefined): StatusMark => {
  switch (health) {
    case "On Track":
      return { rag: "green", label: "Green" };
    case "At Risk":
      return { rag: "amber", label: "Amber" };
    case "Off Track":
      return { rag: "red", label: "Red" };
    default:
      return { rag: "none", label: "Not set" };
  }
};

// ---- Inputs (shaped from the services' results by load.ts) ------------------------------

export interface MilestoneInput {
  title: string;
  baselineDate: string | null;
  forecastDate: string | null;
  actualDate: string | null;
  /** Stored slip band: on_time | minor | material | severe (null reads as on time). */
  slipBand: string | null;
}

export interface DecisionInput {
  text: string;
  neededBy?: string | null;
}

export interface ProjectInput {
  id: string;
  code: string;
  name: string;
  programmeId: string | null;
  programmeName: string;
  phaseName: string;
  phaseIndex: number;
  phaseCount: number;
  managerName: string;
  state: string;
  startDate: string | null;
  finishDate: string | null;
  /** Forecast finish from the stored health, else the plan's finish. */
  forecastFinishDate: string | null;
  baselineFinishDate: string | null;
  overall: Health;
  dimensions: {
    schedule: Health;
    financial: Health;
    effort: Health;
    issue: Health;
    benefit: Health;
  };
  milestones: MilestoneInput[];
  report: {
    reportingDate: string;
    summary: string | null;
    done: string | null;
    next: string | null;
  } | null;
  decisions: DecisionInput[];
  risks: Array<{ title: string; score: number | null; kind: "risk" | "issue" }>;
}

export interface ProgrammeInput {
  id: string;
  name: string;
  overall: Health;
  managerName: string;
  /** The programme's portfolio, for the slide's link to the portfolio overview. */
  portfolioId?: string | null;
}

export interface PackOptions {
  title: string;
  /** Shown in the top label of every slide, e.g. "DTS Programme Board". */
  forumName: string | null;
  orgName: string;
  /** ISO date of the meeting. */
  meetingDate: string;
  /** The organisation's today (ISO). */
  today: string;
  /** The organisation's logo (PNG data URL with its pixel size), or null. */
  logo: LogoImage | null;
  /**
   * The app's address (e.g. https://pmo.originoverthrow.com). When set, portfolio, programme and
   * project slides carry a link back to that page in ORMO.
   */
  appUrl?: string | null;
}

export interface LogoImage {
  data: string;
  width: number;
  height: number;
  /** A mostly white logo on a transparent background: it needs a dark backing, not a white one. */
  light?: boolean;
}

/**
 * Whether a logo is mostly white on a transparent background, from its RGBA pixels. A logo with
 * its own background (hardly any transparent pixels) is not: it shows on anything.
 */
export function isLightLogo(rgba: ArrayLike<number>): boolean {
  let solid = 0;
  let white = 0;
  const total = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    if ((rgba[i + 3] ?? 0) < 128) continue;
    solid++;
    if (Math.min(rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0) > 215) white++;
  }
  return solid > 0 && solid < total * 0.98 && white > solid / 2;
}

// ---- Outputs ------------------------------------------------------------------------------

/** A link from a slide back to the same record in ORMO. */
export interface SlideLink {
  url: string;
  label: string;
}

export interface Header {
  tracker: string;
  status: StatusMark | null;
  headline: string;
  link?: SlideLink | null;
}

export interface RoadmapRow {
  label: string;
  sub: string;
  status: StatusMark;
  start: string | null;
  finish: string | null;
  next: { label: string; date: string } | null;
}

export interface Fact {
  label: string;
  value: string;
}

export interface CoverSlide {
  kind: "cover";
  id: string;
  title: string;
  forumName: string | null;
  orgName: string;
  dateLabel: string;
}

export interface AgendaSlide {
  kind: "agenda";
  id: string;
  tracker: string;
  items: string[];
}

export interface PortfolioSlide {
  kind: "portfolio";
  id: string;
  header: Header;
  kpis: Fact[];
  mode: "projects" | "programmes";
  rows: RoadmapRow[];
  /** Rows left off for space. */
  moreRows: number;
  /** Amber and red projects, shown when the roadmap is by programme. */
  exceptions: string[];
  decisions: string[];
}

export interface ProjectCard {
  name: string;
  status: StatusMark;
  meta: string;
  next: string;
  summary: string;
}

export interface ProgrammeTableRow {
  name: string;
  status: StatusMark;
  phase: string;
  finish: string;
  next: string;
}

export interface ProgrammeSlide {
  kind: "programme";
  id: string;
  header: Header;
  facts: Fact[];
  layout: "cards" | "table";
  cards: ProjectCard[];
  table: ProgrammeTableRow[];
  /** Continuation number (1 for the first slide of the programme). */
  page: number;
  pages: number;
  roadmap: RoadmapRow[];
  decisions: string[];
}

export interface MilestoneRow {
  title: string;
  baseline: string;
  forecast: string;
  date: string | null;
  slip: { band: SlipBand; label: string };
  delivered: boolean;
}

export type SlipBand = "on_time" | "minor" | "material" | "severe";

export interface ProjectSlide {
  kind: "project";
  id: string;
  header: Header;
  facts: Fact[];
  milestoneMode: "table" | "timeline" | "none";
  milestoneTitle: string;
  milestones: MilestoneRow[];
  summary: string;
  done: string;
  next: string;
  health: Array<{ label: string; status: StatusMark; strong?: boolean }>;
  risks: string[];
  moreRisks: number;
  decisions: string[];
}

export type BoardSlide = CoverSlide | AgendaSlide | PortfolioSlide | ProgrammeSlide | ProjectSlide;

export interface SlideDeck {
  title: string;
  logo: LogoImage | null;
  slides: BoardSlide[];
  /** The organisation's brand colour (Settings › Organisation), e.g. "#2a4c96". Null = ORMO blue. */
  accent?: string | null;
}

// ---- Text helpers ---------------------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const parts = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { y: y ?? 1970, m: (m ?? 1) - 1, d: d ?? 1 };
};

/** "30 Jan" */
export const dayMonth = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const { m, d } = parts(iso);
  return `${String(d).padStart(2, "0")} ${MONTHS[m]}`;
};

/** "30 Jan 2027" */
export const fullDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const { y } = parts(iso);
  return `${dayMonth(iso)} ${y}`;
};

/** "December 2026" */
export const monthYear = (iso: string) => {
  const { y, m } = parts(iso);
  return `${LONG_MONTHS[m]} ${y}`;
};

export const dayNumber = (iso: string) => {
  const { y, m, d } = parts(iso);
  return Date.UTC(y, m, d) / 86_400_000;
};

/** Collapses whitespace and bullets into one line of prose. */
export const flatten = (text: string | null | undefined) =>
  (text ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean)
    .map((line) => (/[.!?;:]$/.test(line) ? line : `${line};`))
    .join(" ")
    .replace(/;$/, "")
    .replace(/\s+/g, " ")
    .trim();

/** Cuts text at a word boundary so it is at most max characters, adding "…". */
export const clip = (text: string, max: number) => {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, Math.max(0, max - 1));
  const wordEnds = clean[cut.length] === " ";
  const space = cut.lastIndexOf(" ");
  return `${(wordEnds || space <= max * 0.6 ? cut : cut.slice(0, space)).replace(/[\s,;:.–-]+$/, "")}…`;
};

/** The phase's own name, without a "Phase 4 - " numbering prefix. */
export const phaseLabel = (name: string | null | undefined) =>
  (name ?? "").replace(/^\s*phase\s*\d+\s*[-–—:.]\s*/i, "").trim() || (name ?? "").trim();

const SLIP_LABEL: Record<SlipBand, string> = {
  on_time: "On time",
  minor: "Up to 14 days late",
  material: "15–30 days late",
  severe: "Over 30 days late",
};

export const slipOf = (band: string | null | undefined): { band: SlipBand; label: string } => {
  const b: SlipBand =
    band === "minor" || band === "material" || band === "severe" ? band : "on_time";
  return { band: b, label: SLIP_LABEL[b] };
};

const statusWord = (mark: StatusMark) => (mark.rag === "none" ? "not yet rated" : mark.label);

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- Milestone helpers ------------------------------------------------------------------------

/** The next undelivered milestone by forecast date (or baseline when no forecast). */
export const nextMilestone = (milestones: MilestoneInput[]) =>
  milestones
    .filter((m) => !m.actualDate && (m.forecastDate ?? m.baselineDate))
    .sort((a, b) =>
      (a.forecastDate ?? a.baselineDate ?? "").localeCompare(
        b.forecastDate ?? b.baselineDate ?? "",
      ),
    )[0] ?? null;

const dueWithin30 = (m: MilestoneInput, today: string) => {
  if (m.actualDate || !m.forecastDate) return false;
  const days = dayNumber(m.forecastDate) - dayNumber(today);
  return days >= 0 && days <= 30;
};

const overdue = (m: MilestoneInput, today: string) =>
  !m.actualDate && !!m.forecastDate && dayNumber(m.forecastDate) < dayNumber(today);

const roadmapRow = (p: ProjectInput, sub: string): RoadmapRow => {
  const next = nextMilestone(p.milestones);
  return {
    label: p.name,
    sub,
    status: statusOf(p.overall),
    start: p.startDate,
    finish: p.forecastFinishDate ?? p.finishDate,
    next: next
      ? { label: clip(next.title, 34), date: (next.forecastDate ?? next.baselineDate) as string }
      : null,
  };
};

const decisionsOf = (p: ProjectInput, withName: boolean) =>
  p.decisions.map((d) => {
    const due = d.neededBy ? ` (by ${dayMonth(d.neededBy)})` : "";
    return clip(`${withName ? `${p.name}: ` : ""}${flatten(d.text)}${due}`, 140);
  });

// ---- Builders -------------------------------------------------------------------------------

export const defaultPackTitle = (orgName: string, meetingDate: string) =>
  `${orgName ? `${orgName} ` : ""}Programme Report – ${monthYear(meetingDate)}`.trim();

export function buildCover(options: PackOptions): CoverSlide {
  return {
    kind: "cover",
    id: "cover",
    title: options.title,
    forumName: options.forumName,
    orgName: options.orgName,
    dateLabel: fullDate(options.meetingDate),
  };
}

export function buildAgenda(options: PackOptions, items: string[]): AgendaSlide {
  return {
    kind: "agenda",
    id: "agenda",
    tracker: options.forumName ?? options.title,
    items: items.length ? items : ["", "", "", ""],
  };
}

/** The link to a page of the app, or null when the deck has no app address. */
export function linkTo(options: PackOptions, path: string, label: string): SlideLink | null {
  const base = options.appUrl?.trim().replace(/\/+$/, "");
  return base ? { url: `${base}${path}`, label } : null;
}

/** The portfolio overview, opened on a given portfolio when known. */
const portfolioPath = (portfolioId: string | null | undefined) =>
  portfolioId ? `/portfolio?portfolio=${encodeURIComponent(portfolioId)}` : "/portfolio";

export const trackerFor = (options: PackOptions, what: string) =>
  `${options.forumName ?? "Programme Board"}  |  ${what}`;

/** Characters that fit the top label's one line (12 pt bold capitals across 1,300 px). */
export const TRACKER_LINE = 64;
/** The top label with a record's name cut to fit; a second line would run into the headline. */
const trackerNaming = (options: PackOptions, label: string, name: string, tail = "") => {
  const room = TRACKER_LINE - trackerFor(options, `${label}: ${tail}`).length;
  return trackerFor(options, room >= 10 ? `${label}: ${clip(name, room)}${tail}` : label + tail);
};

export function buildPortfolioSlide(
  options: PackOptions,
  portfolio: { id?: string; name: string; overall: Health },
  projects: ProjectInput[],
  programmes: ProgrammeInput[],
): PortfolioSlide {
  const active = projects.filter((p) => p.state === "Active");
  const scope = active.length ? active : projects;
  const onTrack = scope.filter((p) => p.overall === "On Track").length;
  const milestones = scope.flatMap((p) => p.milestones);
  const due = milestones.filter((m) => dueWithin30(m, options.today)).length;
  const late = milestones.filter((m) => overdue(m, options.today)).length;
  const pct = scope.length ? Math.round((onTrack / scope.length) * 100) : 0;

  const byProject = scope.length <= PORTFOLIO_PROJECT_ROWS;
  let rows: RoadmapRow[];
  let moreRows = 0;
  if (byProject) {
    rows = scope.map((p) => roadmapRow(p, p.programmeName || "No programme"));
  } else {
    const groups = programmes
      .map((prog) => ({ prog, members: scope.filter((p) => p.programmeId === prog.id) }))
      .filter((g) => g.members.length > 0);
    const loose = scope.filter((p) => !programmes.some((prog) => prog.id === p.programmeId));
    if (loose.length)
      groups.push({
        prog: { id: "", name: "No programme", overall: "Not Set", managerName: "" },
        members: loose,
      });
    const all = groups.map(({ prog, members }) => {
      const starts = members
        .map((p) => p.startDate)
        .filter((d): d is string => !!d)
        .sort();
      const finishes = members
        .map((p) => p.forecastFinishDate ?? p.finishDate)
        .filter((d): d is string => !!d)
        .sort();
      const mix = (["On Track", "At Risk", "Off Track"] as const)
        .map((h) => [h, members.filter((p) => p.overall === h).length] as const)
        .filter(([, n]) => n > 0)
        .map(([h, n]) => `${n} ${statusOf(h).label.toLowerCase()}`)
        .join(", ");
      const next = members
        .flatMap((p) => p.milestones)
        .filter((m) => !m.actualDate && m.forecastDate)
        .sort((a, b) => (a.forecastDate as string).localeCompare(b.forecastDate as string))[0];
      return {
        label: prog.name,
        sub: `${plural(members.length, "project")}${mix ? ` · ${mix}` : ""}`,
        status: statusOf(prog.overall),
        start: starts[0] ?? null,
        finish: finishes[finishes.length - 1] ?? null,
        next: next ? { label: clip(next.title, 34), date: next.forecastDate as string } : null,
      } satisfies RoadmapRow;
    });
    rows = all.slice(0, PORTFOLIO_PROGRAMME_ROWS);
    moreRows += Math.max(0, all.length - rows.length);
  }

  const exceptions = byProject
    ? []
    : scope
        .filter((p) => p.overall === "At Risk" || p.overall === "Off Track")
        .sort((a, b) => (a.overall === "Off Track" ? -1 : 0) - (b.overall === "Off Track" ? -1 : 0))
        .map((p) => `${p.name} (${statusOf(p.overall).label})`);

  const decisions = scope.flatMap((p) => decisionsOf(p, true));
  const lead =
    scope.length === 0
      ? `${portfolio.name} has no active projects`
      : onTrack === scope.length
        ? `${scope.length === 1 ? "The one active project is" : `All ${scope.length} active projects are`} on track`
        : `${onTrack} of ${scope.length} active projects are on track`;
  const tail =
    scope.length === 0
      ? ""
      : `, with ${plural(due, "milestone")} due in the next 30 days and ${late === 0 ? "none" : late} overdue`;
  const decisionTail = decisions.length ? `; ${plural(decisions.length, "decision")} needed` : "";

  return {
    kind: "portfolio",
    id: "portfolio",
    header: {
      tracker: trackerNaming(options, "Portfolio overview", portfolio.name),
      status: statusOf(portfolio.overall),
      headline: clip(`${lead}${tail}${decisionTail}`, HEADLINE_MAX),
      link: linkTo(options, portfolioPath(portfolio.id), "Open portfolio in ORMO"),
    },
    kpis: [
      { value: String(scope.length), label: active.length ? "active projects" : "projects" },
      { value: `${pct}%`, label: "on track" },
      { value: String(due), label: "milestones due in the next 30 days" },
      { value: String(late), label: "milestones overdue" },
    ],
    mode: byProject ? "projects" : "programmes",
    rows,
    moreRows,
    exceptions,
    decisions,
  };
}

export function buildProgrammeSlides(
  options: PackOptions,
  programme: ProgrammeInput,
  projects: ProjectInput[],
): ProgrammeSlide[] {
  const status = statusOf(programme.overall);
  // Programme summaries link to the portfolio overview, where the programme sits among the rest.
  const link = linkTo(options, portfolioPath(programme.portfolioId), "Open portfolio in ORMO");
  const onTrack = projects.filter((p) => p.overall === "On Track").length;
  const milestones = projects.flatMap((p) => p.milestones);
  const delivered = milestones.filter((m) => m.actualDate).length;
  const late = milestones.filter((m) => overdue(m, options.today)).length;
  const due = milestones.filter((m) => dueWithin30(m, options.today)).length;
  const decisions = projects.flatMap((p) => decisionsOf(p, projects.length > 1));
  const facts: Fact[] = [
    {
      label: "Projects",
      value: `${projects.length} active, ${onTrack === projects.length ? (projects.length === 1 ? "on track" : "all on track") : `${onTrack} on track`}`,
    },
    { label: "Milestones", value: `${delivered} of ${milestones.length} delivered` },
    { label: "Due in 30 days", value: String(due) },
    { label: "Overdue", value: String(late) },
  ];

  const next = nextMilestone(milestones);
  // Two lines hold about 130 characters: a longer headline would push the timeline off the slide,
  // so the name is shortened and the next milestone (shown in the timeline) is left out.
  const lead = `${clip(programme.name, 64)} is ${statusWord(status)}: ${
    projects.length === 0
      ? "no active projects"
      : onTrack === projects.length
        ? projects.length === 1
          ? "its project is on track"
          : projects.length === 2
            ? "both projects are on track"
            : `all ${projects.length} projects are on track`
        : `${onTrack} of ${projects.length} projects are on track`
  }`;
  const nextPart = next
    ? `, next milestone ${clip(next.title, 40)} on ${dayMonth(next.forecastDate ?? next.baselineDate)}`
    : "";
  const decisionPart = decisions.length ? `; ${plural(decisions.length, "decision")} needed` : "";
  const full = `${lead}${nextPart}${decisionPart}`;
  const headline = full.length <= 130 ? full : clip(`${lead}${decisionPart}`, HEADLINE_MAX);
  const tracker = (tail = "") => trackerNaming(options, "Programme overview", programme.name, tail);
  const base = {
    kind: "programme" as const,
    facts,
    decisions,
  };

  if (projects.length <= PROGRAMME_CARD_LIMIT) {
    return [
      {
        ...base,
        id: `programme-${programme.id}`,
        header: { tracker: tracker(), status, headline, link },
        layout: "cards",
        cards: projects.map((p) => {
          const nm = nextMilestone(p.milestones);
          return {
            name: p.name,
            status: statusOf(p.overall),
            meta: `${phaseLabel(p.phaseName) || "No phase"} · finish ${fullDate(p.forecastFinishDate ?? p.finishDate)}`,
            next: nm
              ? `${clip(nm.title, projects.length === 3 ? 26 : 40)}, ${dayMonth(nm.forecastDate ?? nm.baselineDate)}`
              : "No open milestones",
            summary: clip(
              flatten(p.report?.summary) || flatten(p.report?.done) || "No highlight report yet",
              projects.length === 1 ? 220 : projects.length === 2 ? 130 : 90,
            ),
          };
        }),
        table: [],
        page: 1,
        pages: 1,
        roadmap: projects.map((p) => roadmapRow(p, phaseLabel(p.phaseName) || "No phase")),
      },
    ];
  }

  const rows: ProgrammeTableRow[] = projects.map((p) => {
    const nm = nextMilestone(p.milestones);
    return {
      name: clip(p.name, 44),
      status: statusOf(p.overall),
      phase: clip(phaseLabel(p.phaseName) || "—", 22),
      finish: fullDate(p.forecastFinishDate ?? p.finishDate),
      next: nm ? `${clip(nm.title, 20)}, ${dayMonth(nm.forecastDate ?? nm.baselineDate)}` : "—",
    };
  });
  const pages = Math.ceil(rows.length / PROGRAMME_TABLE_ROWS);
  return Array.from({ length: pages }, (_, i) => ({
    ...base,
    id: `programme-${programme.id}-${i + 1}`,
    header: {
      tracker: tracker(pages > 1 ? ` (${i + 1} of ${pages})` : ""),
      status,
      headline,
      link,
    },
    layout: "table" as const,
    cards: [],
    table: rows.slice(i * PROGRAMME_TABLE_ROWS, (i + 1) * PROGRAMME_TABLE_ROWS),
    page: i + 1,
    pages,
    roadmap: [],
    decisions: i === pages - 1 ? decisions : [],
  }));
}

export function buildProjectSlide(options: PackOptions, p: ProjectInput): ProjectSlide {
  const status = statusOf(p.overall);
  const ordered = [...p.milestones].sort((a, b) =>
    (a.actualDate ?? a.forecastDate ?? a.baselineDate ?? "").localeCompare(
      b.actualDate ?? b.forecastDate ?? b.baselineDate ?? "",
    ),
  );
  const rows: MilestoneRow[] = ordered.map((m) => ({
    title: m.title,
    baseline: dayMonth(m.baselineDate),
    forecast: dayMonth(m.actualDate ?? m.forecastDate),
    date: m.actualDate ?? m.forecastDate ?? m.baselineDate,
    slip: slipOf(m.slipBand),
    delivered: !!m.actualDate,
  }));
  const mode: ProjectSlide["milestoneMode"] =
    rows.length === 0 ? "none" : rows.length <= PROJECT_TABLE_MILESTONES ? "table" : "timeline";
  const open = rows.filter((r) => !r.delivered);
  const late = open.filter((r) => r.slip.band !== "on_time").length;
  const milestoneTitle =
    rows.length === 0
      ? "Milestones"
      : open.length === 0
        ? "Milestones: all delivered"
        : late === 0
          ? `Milestones: ${open.length === 1 ? "the open one is" : `all ${open.length} open`} forecast on time`
          : `Milestones: ${late} of ${open.length} forecast late`;

  const nm = nextMilestone(p.milestones);
  const decisions = decisionsOf(p, false);
  const clause = decisions.length
    ? `${plural(decisions.length, "decision")} needed from the Board`
    : nm
      ? `${clip(nm.title, 50)} is forecast ${
          slipOf(nm.slipBand).band === "on_time"
            ? "on time"
            : slipOf(nm.slipBand).label.toLowerCase()
        } for ${dayMonth(nm.forecastDate ?? nm.baselineDate)}`
      : p.risks.length === 0
        ? "no open risks or issues"
        : `${plural(p.risks.length, "open risk or issue", "open risks and issues")}`;

  const finish = p.forecastFinishDate ?? p.finishDate;
  const finishNote =
    p.baselineFinishDate && finish && p.baselineFinishDate !== finish
      ? ` (baseline ${dayMonth(p.baselineFinishDate)})`
      : "";
  const summary = flatten(p.report?.summary);
  const done = flatten(p.report?.done);
  const nextText = flatten(p.report?.next);
  return {
    kind: "project",
    id: `project-${p.id}`,
    header: {
      tracker: trackerNaming(options, "Project update", p.name),
      status,
      headline: clip(`${p.name} is ${statusWord(status)}: ${clause}`, HEADLINE_MAX),
      link: linkTo(
        options,
        `/portfolio/projects/${encodeURIComponent(p.code)}`,
        "Open project in ORMO",
      ),
    },
    facts: [
      { label: "Programme", value: clip(p.programmeName || "No programme", 32) },
      { label: "Project manager", value: clip(p.managerName || "Unassigned", 22) },
      {
        label: "Phase",
        value: clip(phaseLabel(p.phaseName) || "—", 26),
      },
      { label: "Forecast finish", value: `${fullDate(finish)}${finishNote}` },
    ],
    milestoneMode: mode,
    milestoneTitle,
    milestones: rows,
    summary: clip(summary || "No summary in the last highlight report", 110),
    done: clip(done || "Nothing recorded", 110),
    next: clip(nextText || "Nothing recorded", 110),
    health: [
      { label: "Overall", status, strong: true },
      { label: "Schedule", status: statusOf(p.dimensions.schedule) },
      { label: "Financial", status: statusOf(p.dimensions.financial) },
      { label: "Effort", status: statusOf(p.dimensions.effort) },
      { label: "Issues & risks", status: statusOf(p.dimensions.issue) },
      { label: "Benefits", status: statusOf(p.dimensions.benefit) },
    ],
    risks: p.risks
      .slice(0, 2)
      .map((r) => clip(`${r.title}${r.score != null ? ` (score ${r.score})` : ""}`, 70)),
    moreRisks: Math.max(0, p.risks.length - 2),
    decisions,
  };
}

/**
 * Groups milestones for the timeline: same-day milestones share one point, and at most
 * PROJECT_TIMELINE_POINTS points are kept (the open ones first, then the latest delivered).
 */
export function timelinePoints(rows: MilestoneRow[]) {
  const byDate = new Map<string, MilestoneRow[]>();
  for (const row of rows) {
    if (!row.date) continue;
    const list = byDate.get(row.date) ?? [];
    list.push(row);
    byDate.set(row.date, list);
  }
  const points = [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      date,
      label:
        list.length === 1
          ? (list[0] as MilestoneRow).title
          : `${(list[0] as MilestoneRow).title} +${list.length - 1} more`,
      delivered: list.every((r) => r.delivered),
      band: list.reduce<SlipBand>((worst, r) => {
        const order: SlipBand[] = ["on_time", "minor", "material", "severe"];
        return order.indexOf(r.slip.band) > order.indexOf(worst) ? r.slip.band : worst;
      }, "on_time"),
    }));
  if (points.length <= PROJECT_TIMELINE_POINTS) return points;
  const open = points.filter((p) => !p.delivered);
  const done = points.filter((p) => p.delivered);
  const keep = [...done.slice(-Math.max(0, PROJECT_TIMELINE_POINTS - open.length)), ...open].slice(
    0,
    PROJECT_TIMELINE_POINTS,
  );
  return keep.sort((a, b) => a.date.localeCompare(b.date));
}

/** The months a roadmap spans: from the earliest start (or today) to the latest finish. */
export function roadmapWindow(rows: RoadmapRow[], today: string) {
  const dates = rows
    .flatMap((r) => [r.start, r.finish, r.next?.date])
    .filter((d): d is string => !!d);
  dates.push(today);
  dates.sort();
  const first = parts(dates[0] as string);
  const last = parts(dates[dates.length - 1] as string);
  const startMonth = first.y * 12 + first.m;
  const endMonth = Math.max(startMonth + 2, last.y * 12 + last.m);
  const from = `${Math.floor(startMonth / 12)}-${String((startMonth % 12) + 1).padStart(2, "0")}-01`;
  const endNext = endMonth + 1;
  const to = `${Math.floor(endNext / 12)}-${String((endNext % 12) + 1).padStart(2, "0")}-01`;
  const months: Array<{ label: string; start: string }> = [];
  for (let k = startMonth; k <= endMonth; k++) {
    months.push({
      label: MONTHS[k % 12] as string,
      start: `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}-01`,
    });
  }
  return { from, to, months };
}

/** Position (0–1) of an ISO date in a window, clamped. */
export const fraction = (iso: string, window: { from: string; to: string }) => {
  const span = dayNumber(window.to) - dayNumber(window.from);
  const f = (dayNumber(iso) - dayNumber(window.from)) / span;
  return Math.min(1, Math.max(0, f));
};

export interface DeckSelection {
  cover: boolean;
  agenda: string[] | null;
  portfolio: { id?: string; name: string; overall: Health } | null;
  programmeIds: string[];
  projectIds: string[];
}

/** The whole pack, in board order: cover, agenda, portfolio, each programme, each project. */
export function buildDeck(
  options: PackOptions,
  selection: DeckSelection,
  projects: ProjectInput[],
  programmes: ProgrammeInput[],
): SlideDeck {
  const slides: BoardSlide[] = [];
  if (selection.cover) slides.push(buildCover(options));
  if (selection.agenda) slides.push(buildAgenda(options, selection.agenda));
  if (selection.portfolio)
    slides.push(buildPortfolioSlide(options, selection.portfolio, projects, programmes));
  for (const id of selection.programmeIds) {
    const programme = programmes.find((p) => p.id === id);
    if (!programme) continue;
    slides.push(
      ...buildProgrammeSlides(
        options,
        programme,
        projects.filter((p) => p.programmeId === id && p.state === "Active"),
      ),
    );
  }
  for (const id of selection.projectIds) {
    const project = projects.find((p) => p.id === id);
    if (project) slides.push(buildProjectSlide(options, project));
  }
  return { title: options.title, logo: options.logo, slides };
}

/** Replaces one slide's headline (the builder's edit box). */
export const withHeadline = (deck: SlideDeck, slideId: string, headline: string): SlideDeck => ({
  ...deck,
  slides: deck.slides.map((s) =>
    s.id === slideId && "header" in s ? { ...s, header: { ...s.header, headline } } : s,
  ),
});

/** A safe file name for the download. */
export const fileNameFor = (title: string) =>
  `${
    title
      .replace(/[^\p{L}\p{N}\-– ]+/gu, "")
      .replace(/\s+/g, " ")
      .trim() || "Board slides"
  }.pptx`;
