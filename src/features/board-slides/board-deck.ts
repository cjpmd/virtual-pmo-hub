// Project Board deck: the view models for one project's full board pack (cover, executive
// summary, then a slide per section the project has records for). Pure functions, like model.ts:
// the data arrives already loaded through src/services, ratings are the stored ones from the
// database, and render-board-deck.ts draws what these functions return.
//
// Rules:
//   - A section with nothing recorded makes no slide.
//   - Every headline states what the slide shows, written from the data and editable.
//   - A main slide shows what matters most (worst, soonest); the full list goes in the appendix.
//   - Cash-releasing and non-cash benefits are never added together.
import { isCashReleasing } from "@/lib/benefit-classification";
import { toIsoDate } from "@/lib/format";
import type { Health } from "@/data/types";
import type { BenefitView } from "@/services/benefits";
import type { ChangeView, ResolvedDecision } from "@/services/decisions";
import type { ResolvedDependency } from "@/services/dependencies";
import type { ProjectFinancialData } from "@/services/financials";
import { gridMonths, monthlySeries, summarise } from "@/services/financials-calc";
import type { LessonView } from "@/services/lessons";
import type { ProjectOverviewData } from "@/services/project-overview";
import type { IssueItem, RiskItem } from "@/services/project-records";
import { isOverdue, rankRaid, scheduleStats } from "@/services/project-schedule";
import {
  personCapacity,
  weekStarts,
  weeklyAllocation,
  type ResourceData,
} from "@/services/resources";
import type {
  BlockedItem,
  SprintBurndown,
  SprintForecast,
  VelocityRow,
} from "@/services/sprint-reports";
import type { TaskView } from "@/services/work-items";
import {
  type BoardSlide,
  type Header,
  type PackOptions,
  type ProjectInput,
  type Rag,
  type SlideDeck,
  buildCover,
  buildProjectSlide,
  clip,
  dayMonth,
  dayNumber,
  flatten,
  fullDate,
  linkTo,
  phaseLabel,
  plural,
  slipOf,
  statusOf,
  trackerFor,
  HEADLINE_MAX,
} from "./model";

// ---- Inputs ---------------------------------------------------------------------------------

/** Everything the deck can show. A part is null when it couldn't be read. */
export interface BoardDeckData {
  today: string;
  overview: ProjectOverviewData | null;
  tasks: TaskView[] | null;
  raid: { risks: RiskItem[]; issues: IssueItem[] } | null;
  /** This project's decisions and change requests. */
  decisions: ResolvedDecision[] | null;
  changes: ChangeView[] | null;
  /** Names for owner ids on risks and issues. */
  people: Map<string, string>;
  resources: ResourceData | null;
  dependencies: { weDependOn: ResolvedDependency[]; dependsOnUs: ResolvedDependency[] } | null;
  financials: ProjectFinancialData | null;
  /** Benefits this project contributes to. */
  benefits: BenefitView[] | null;
  lessons: LessonView[] | null;
  sprints: {
    /** What the units are, e.g. "points". */
    unit: string;
    forecast: SprintForecast | null;
    burndown: SprintBurndown | null;
    goal: string;
    velocity: VelocityRow[];
    blocked: BlockedItem[];
  } | null;
}

export interface BoardDeckOptions extends PackOptions {
  /** Money as the organisation writes it, short (£1.2m). */
  money: (value: number) => string;
  /** The currency symbol, for chart axes. */
  currency: string;
  /** Show roles instead of names on the resources slide. */
  rolesOnly: boolean;
}

// ---- Outputs --------------------------------------------------------------------------------

export type Tone = "good" | "warn" | "bad" | "muted";

export interface Kpi {
  value: string;
  label: string;
  tone?: Tone | undefined;
}

export interface RichCell {
  text: string;
  rag?: Rag;
  tone?: Tone;
  bold?: boolean;
  /** 0–1: a progress bar beside the text. */
  bar?: number;
  /** 0–1: background shading (the resource heat map). */
  shade?: number;
}
export type Cell = string | RichCell;

export interface TableBlock {
  type: "table";
  title?: string;
  /** Relative widths. */
  columns: Array<{ label: string; w: number; align?: "right" | "center" }>;
  rows: Cell[][];
  /** Lines of text a row may take. */
  lines: 1 | 2 | 3;
  /** Under the table, e.g. "+4 more in the appendix". */
  note?: string | undefined;
}

export interface ListBlock {
  type: "list";
  title: string;
  items: string[];
  empty: string;
}

export interface ChartSeries {
  name: string;
  values: Array<number | null>;
  colour: "accent" | "navy" | "grey" | "bar";
  dash?: boolean;
}
export interface ChartBlock {
  type: "chart";
  title: string;
  chart: "line" | "bar";
  labels: string[];
  series: ChartSeries[];
  /** Excel number format for the value axis. */
  format: string;
}

export interface GanttRow {
  label: string;
  kind: "group" | "task";
  start: string;
  finish: string;
  percent: number;
  /** Not finished and past the finish date (for a group: at least one task is). */
  late: boolean;
  sub: string;
}
export interface GanttBlock {
  type: "gantt";
  rows: GanttRow[];
  milestones: Array<{ label: string; date: string; delivered: boolean; band: string }>;
  note?: string | undefined;
}

export interface HeatmapBlock {
  type: "heatmap";
  title: string;
  /** Row 0 is probability 5; column 0 is impact 1. */
  cells: Array<Array<{ count: number; level: Rag }>>;
}

export interface HealthBlock {
  type: "health";
  title: string;
  months: string[];
  rows: Array<{ label: string; strong?: boolean; values: Rag[] }>;
}

export interface DecisionsBlock {
  type: "decisions";
  cards: Array<{
    ref: string;
    title: string;
    context: string;
    options: string[];
    facts: Array<{ label: string; value: string; tone?: Tone | undefined }>;
  }>;
}

export type Block =
  TableBlock | ListBlock | ChartBlock | GanttBlock | HeatmapBlock | HealthBlock | DecisionsBlock;

export type SectionKey =
  | "decisions"
  | "progress"
  | "plan"
  | "milestones"
  | "sprints"
  | "velocity"
  | "resources"
  | "dependencies"
  | "raid"
  | "financials"
  | "changes"
  | "benefits"
  | "lessons"
  | "next";

export interface SectionSlide {
  kind: "section";
  id: string;
  key: SectionKey;
  header: Header;
  kpis: Kpi[];
  left: Block;
  right?: Block;
  /** The left block's share of the width (default 0.5). */
  split?: number;
}

export type DeckSlide = BoardSlide | SectionSlide;
export interface BoardDeck extends Omit<SlideDeck, "slides"> {
  slides: DeckSlide[];
}

export const SECTIONS: ReadonlyArray<{ key: SectionKey; label: string }> = [
  { key: "decisions", label: "Decisions for the Board" },
  { key: "progress", label: "Progress since last report" },
  { key: "plan", label: "Project plan" },
  { key: "milestones", label: "Milestones" },
  { key: "sprints", label: "Sprint delivery" },
  { key: "velocity", label: "Team velocity" },
  { key: "resources", label: "Resources" },
  { key: "dependencies", label: "Dependencies" },
  { key: "raid", label: "Risks and issues" },
  { key: "financials", label: "Financials" },
  { key: "changes", label: "Changes" },
  { key: "benefits", label: "Benefits" },
  { key: "lessons", label: "Lessons" },
  { key: "next", label: "Next period and actions" },
];
const LABEL = Object.fromEntries(SECTIONS.map((s) => [s.key, s.label])) as Record<
  SectionKey,
  string
>;

export interface BuiltSection {
  main: SectionSlide[];
  appendix: SectionSlide[];
}
const NONE: BuiltSection = { main: [], appendix: [] };

// ---- Limits ---------------------------------------------------------------------------------

export const DECISIONS_PER_SLIDE = 3;
export const GANTT_ROWS = 11;
export const HALF_TABLE_ROWS = 5;
/** Rows on an appendix slide, by lines of text a row takes. */
export const APPENDIX_ROWS = { 1: 14, 2: 9, 3: 7 } as const;
const UPCOMING_DAYS = 60;

// ---- Helpers --------------------------------------------------------------------------------

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (month: string) =>
  `${MONTH[Number(month.slice(5, 7)) - 1] ?? ""} ${month.slice(2, 4)}`;
const byDate = (a: string | null | undefined, b: string | null | undefined) =>
  (a || "9999").localeCompare(b || "9999");
const HEALTH_RANK: Record<Health, number> = {
  "Off Track": 0,
  "At Risk": 1,
  "On Track": 2,
  "Not Set": 3,
};
const ragCell = (health: Health): RichCell => {
  const mark = statusOf(health);
  return { text: mark.label, rag: mark.rag };
};
const lineList = (text: string | null | undefined) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((line) => flatten(line))
    .filter(Boolean);
const signed = (value: number, text: string) => (value > 0 ? `+${text}` : text);
const dayWord = (days: number) => plural(Math.abs(days), "day");

const PATH: Record<SectionKey, string> = {
  decisions: "?tab=raid&sub=decisions",
  progress: "?tab=status",
  plan: "?tab=plan&sub=tasks",
  milestones: "?tab=plan&sub=milestones",
  sprints: "?tab=delivery",
  velocity: "?tab=delivery",
  resources: "?tab=resources",
  dependencies: "?tab=plan&sub=dependencies",
  raid: "?tab=raid&sub=risks",
  financials: "?tab=financials",
  changes: "?tab=raid&sub=changes",
  benefits: "?tab=benefits",
  lessons: "?tab=raid&sub=lessons",
  next: "?tab=plan&sub=milestones",
};

interface Make {
  options: BoardDeckOptions;
  project: ProjectInput;
  data: BoardDeckData;
}

/** The top label on one line: the project's name gives way to a long forum or section name. */
const TRACKER_MAX = 76;
function trackerLine(options: BoardDeckOptions, name: string, label: string) {
  const room = TRACKER_MAX - trackerFor(options, `: ${label}`).length;
  return trackerFor(options, room >= 10 ? `${clip(name, room)}: ${label}` : label);
}

type SlideBody = Pick<SectionSlide, "kpis" | "left" | "right" | "split">;

function slide(
  { options, project }: Make,
  key: SectionKey,
  headline: string,
  body: SlideBody,
  extra: { status?: Health | undefined; suffix?: string; appendix?: boolean } = {},
): SectionSlide {
  const label = `${extra.appendix ? "Appendix: " : ""}${LABEL[key]}${extra.suffix ?? ""}`;
  return {
    kind: "section",
    id: `${extra.appendix ? "appendix-" : ""}${key}${extra.suffix ?? ""}`,
    key,
    header: {
      tracker: trackerLine(options, project.name, label),
      status: extra.status && extra.status !== "Not Set" ? statusOf(extra.status) : null,
      headline: clip(headline, HEADLINE_MAX),
      link: linkTo(
        options,
        `/portfolio/projects/${encodeURIComponent(project.code)}${PATH[key]}`,
        "Open in ORMO",
      ),
    },
    ...body,
  };
}

/** A full table on as many appendix slides as it needs. */
function appendixTable(
  make: Make,
  key: SectionKey,
  headline: string,
  table: Pick<TableBlock, "columns" | "rows" | "lines">,
): SectionSlide[] {
  const size = APPENDIX_ROWS[table.lines];
  const pages = Math.ceil(table.rows.length / size);
  return Array.from({ length: pages }, (_, i) =>
    slide(
      make,
      key,
      headline,
      {
        kpis: [],
        left: { type: "table", ...table, rows: table.rows.slice(i * size, (i + 1) * size) },
      },
      { appendix: true, suffix: pages > 1 ? ` (${i + 1} of ${pages})` : "" },
    ),
  );
}

const more = (total: number, shown: number) =>
  total > shown ? `+${total - shown} more in the appendix` : undefined;

// ---- Sections -------------------------------------------------------------------------------

export const pendingDecisions = (data: BoardDeckData) =>
  (data.decisions ?? [])
    .filter((d) => d.status === "Pending")
    .sort((a, b) => byDate(a.neededBy, b.neededBy));

function decisions(make: Make): BuiltSection {
  const pending = pendingDecisions(make.data);
  const cards: DecisionsBlock["cards"] = pending.map((d) => ({
    ref: d.reference,
    title: d.title,
    context: flatten(d.context),
    options: d.options.map((o) => {
      const [pro, con] = [o.pros[0], o.cons[0]];
      const why = [pro && `for: ${flatten(pro)}`, con && `against: ${flatten(con)}`].filter(
        Boolean,
      );
      return `${o.title}${why.length ? ` (${why.join("; ")})` : ""}`;
    }),
    facts: [
      {
        label: "Needed by",
        value: d.neededBy ? `${fullDate(d.neededBy)}${d.overdue ? " (overdue)" : ""}` : "No date",
        tone: d.overdue ? "bad" : undefined,
      },
      { label: "Decided by", value: d.forum || d.decisionMaker || "Not set" },
      { label: "Affects", value: d.impactSummary || "Not set" },
    ],
  }));
  // The last highlight report's own words, when they aren't recorded as decisions.
  const free = flatten(make.data.overview?.latestReport?.decisionsNeeded);
  if (free && !/^(nothing( recorded)?|none|n\/a|-)\.?$/i.test(free))
    cards.push({
      ref: "Highlight report",
      title: clip(free, 160),
      context: "",
      options: [],
      facts: [
        {
          label: "Raised",
          value: fullDate(make.data.overview?.latestReport?.reportingDate),
        },
      ],
    });
  if (!cards.length) return NONE;
  const overdue = pending.filter((d) => d.overdue).length;
  const first = pending.find((d) => d.neededBy);
  const headline = `${plural(cards.length, "decision is", "decisions are")} pending${
    overdue
      ? `, ${overdue === cards.length ? (overdue === 1 ? "and it is" : "all") : overdue} past the date needed`
      : first
        ? `, ${cards.length === 1 ? "needed" : "the first needed"} by ${dayMonth(first.neededBy)}`
        : ""
  }`;
  const pages = Math.ceil(cards.length / DECISIONS_PER_SLIDE);
  return {
    main: Array.from({ length: pages }, (_, i) =>
      slide(
        make,
        "decisions",
        headline,
        {
          kpis: [],
          left: {
            type: "decisions",
            cards: cards.slice(i * DECISIONS_PER_SLIDE, (i + 1) * DECISIONS_PER_SLIDE),
          },
        },
        { suffix: pages > 1 ? ` (${i + 1} of ${pages})` : "" },
      ),
    ),
    appendix: [],
  };
}

function progress(make: Make): BuiltSection {
  const o = make.data.overview;
  const report = o?.latestReport ?? null;
  const months = (o?.healthMonths ?? []).slice(-6);
  if (!o || (!report && months.length < 2)) return NONE;
  const last = months.at(-1);
  const before = months.at(-2);
  const word = (h: Health) => statusOf(h).label;
  let headline: string;
  if (last && before && last.evidenced.overall !== "Not Set") {
    if (
      last.evidenced.overall !== before.evidenced.overall &&
      before.evidenced.overall !== "Not Set"
    )
      headline = `Overall health moved from ${word(before.evidenced.overall)} to ${word(last.evidenced.overall)} in ${monthLabel(last.month)}`;
    else {
      let since = last.month;
      for (const m of [...months].reverse()) {
        if (m.evidenced.overall !== last.evidenced.overall) break;
        since = m.month;
      }
      headline = `Overall health has been ${word(last.evidenced.overall)} since ${monthLabel(since)}`;
    }
  } else
    headline = report
      ? `Progress reported on ${fullDate(report.reportingDate)}`
      : "Progress to date";
  const stats = scheduleStats(o.milestones, o.today);
  if (stats.total) headline += `; ${stats.delivered} of ${stats.total} milestones delivered`;
  const dims = [
    ["overall", "Overall"],
    ["schedule", "Schedule"],
    ["financial", "Financial"],
    ["effort", "Effort"],
    ["issue", "Issues & risks"],
    ["benefit", "Benefits"],
  ] as const;
  const done = lineList(report?.accomplished);
  return {
    main: [
      slide(
        make,
        "progress",
        headline,
        {
          kpis: [],
          split: months.length ? 0.55 : 1,
          left: {
            type: "list",
            title: report ? `Report of ${dayMonth(report.reportingDate)}` : "Done",
            items: [...(report?.comments ? [flatten(report.comments)] : []), ...done],
            empty: "Nothing recorded in the last highlight report",
          },
          ...(months.length && {
            right: {
              type: "health" as const,
              title: "Health at each month end",
              months: months.map((m) => monthLabel(m.month)),
              rows: dims.map(([key, label]) => ({
                label,
                strong: key === "overall",
                values: months.map((m) => statusOf(m.evidenced[key]).rag),
              })),
            },
          }),
        },
        { status: make.project.overall },
      ),
    ],
    appendix: [],
  };
}

/** Tasks that carry the work: cancelled ones and parents of other tasks are left out. */
export function leafTasks(tasks: TaskView[]) {
  const live = tasks.filter((t) => t.status !== "cancelled");
  const parents = new Set(live.map((t) => t.parentId).filter(Boolean));
  return live.filter((t) => !parents.has(t.id));
}
const taskDone = (t: TaskView) => t.status === "done" || t.percentComplete >= 100;

export function ganttRows(tasks: TaskView[], today: string, limit = GANTT_ROWS) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const dated = leafTasks(tasks)
    .filter((t) => !t.undated)
    .map((t) => ({
      task: t,
      start: toIsoDate(t.start) ?? today,
      finish: toIsoDate(t.finish) ?? today,
    }));
  const rootOf = (t: TaskView) => {
    let at = t;
    for (let i = 0; i < 10 && at.parentId; i++) {
      const up = byId.get(at.parentId);
      if (!up) break;
      at = up;
    }
    return at;
  };
  // Groups are the plan's buckets; with only one, the top-level parent tasks.
  const buckets = new Set(dated.map((d) => d.task.bucket));
  const nested = dated.some((d) => d.task.parentId);
  const nameOf = (t: TaskView) =>
    buckets.size > 1 || !nested ? t.bucket : rootOf(t).title || t.bucket;
  const groups = new Map<string, typeof dated>();
  for (const d of dated) {
    const name = nameOf(d.task);
    groups.set(name, [...(groups.get(name) ?? []), d]);
  }
  const isLate = (d: (typeof dated)[number]) => !taskDone(d.task) && d.finish < today;
  const taskRow = (d: (typeof dated)[number]): GanttRow => ({
    label: d.task.title,
    kind: "task",
    start: d.start < d.finish ? d.start : d.finish,
    finish: d.finish,
    percent: taskDone(d.task) ? 100 : d.task.percentComplete,
    late: isLate(d),
    sub: "",
  });
  const groupRows = [...groups.entries()]
    .map(([name, items]) => {
      const lateCount = items.filter(isLate).length;
      return {
        items: [...items].sort((a, b) => byDate(a.start, b.start) || byDate(a.finish, b.finish)),
        row: {
          label: name,
          kind: "group",
          start: items.map((d) => (d.start < d.finish ? d.start : d.finish)).sort()[0] as string,
          finish: items
            .map((d) => d.finish)
            .sort()
            .at(-1) as string,
          percent: Math.round(
            items.reduce((sum, d) => sum + (taskDone(d.task) ? 100 : d.task.percentComplete), 0) /
              items.length,
          ),
          late: lateCount > 0,
          sub: `${plural(items.length, "task")}${lateCount ? `, ${lateCount} late` : ""}`,
        } satisfies GanttRow,
      };
    })
    .sort((a, b) => byDate(a.row.start, b.row.start) || byDate(a.row.finish, b.row.finish));
  const all =
    groupRows.length === 1
      ? (groupRows[0]?.items ?? []).map(taskRow)
      : dated.length + groupRows.length <= limit
        ? groupRows.flatMap((g) => [g.row, ...g.items.map(taskRow)])
        : groupRows.map((g) => g.row);
  return {
    rows: all.slice(0, limit),
    hidden: Math.max(0, all.length - limit),
    total: leafTasks(tasks).length,
    done: leafTasks(tasks).filter(taskDone).length,
    late: dated.filter(isLate).length,
    undated: leafTasks(tasks).length - dated.length,
  };
}

function planMilestones(o: ProjectOverviewData | null, max = 6) {
  const all = [...(o?.milestones ?? [])].sort((a, b) =>
    byDate(a.actualDate ?? a.forecastDate, b.actualDate ?? b.forecastDate),
  );
  // Open ones first claim the space, then the latest delivered.
  const open = all.filter((m) => !m.actualDate);
  const done = all.filter((m) => m.actualDate);
  const keep = [
    ...open.slice(0, max),
    ...done.slice(-Math.max(0, max - open.length) || done.length),
  ];
  return keep.slice(0, max).map((m) => ({
    label: m.title,
    date: m.actualDate ?? m.forecastDate,
    delivered: !!m.actualDate,
    band: slipOf(m.slipBand).band as string,
  }));
}

function plan(make: Make): BuiltSection {
  const { data, project } = make;
  if (!data.tasks) return NONE;
  const g = ganttRows(data.tasks, data.today);
  if (!g.rows.length) return NONE;
  const finish = project.forecastFinishDate ?? project.finishDate;
  const headline = `${g.done} of ${plural(g.total, "task is", "tasks are")} complete${
    g.late ? ` and ${g.late} ${g.late === 1 ? "is" : "are"} past the planned finish` : ", none late"
  }${finish ? `; the project is forecast to finish on ${fullDate(finish)}` : ""}`;
  const notes = [
    g.hidden ? `+${g.hidden} more not shown` : "",
    g.undated ? `${plural(g.undated, "task has", "tasks have")} no dates and can't be drawn` : "",
  ].filter(Boolean);
  return {
    main: [
      slide(
        make,
        "plan",
        headline,
        {
          kpis: [],
          left: {
            type: "gantt",
            rows: g.rows,
            milestones: planMilestones(data.overview),
            note: notes.join("  ·  ") || undefined,
          },
        },
        { status: project.dimensions.schedule },
      ),
    ],
    appendix: [],
  };
}

/** Every task, for the optional appendix. */
export function taskAppendix(
  options: BoardDeckOptions,
  project: ProjectInput,
  data: BoardDeckData,
): SectionSlide[] {
  const tasks = leafTasks(data.tasks ?? []);
  if (!tasks.length) return [];
  const rows = [...tasks]
    .sort(
      (a, b) =>
        a.bucket.localeCompare(b.bucket) ||
        byDate(toIsoDate(a.start), toIsoDate(b.start)) ||
        a.title.localeCompare(b.title),
    )
    .map((t): Cell[] => {
      const finish = toIsoDate(t.finish);
      const late = !t.undated && !taskDone(t) && !!finish && finish < data.today;
      return [
        { text: t.title, bold: true },
        t.bucket,
        t.assignees.filter(Boolean).join(", ") || "Unassigned",
        t.undated ? "—" : dayMonth(toIsoDate(t.start)),
        t.undated ? "—" : { text: dayMonth(finish), ...(late && { tone: "bad" as const }) },
        {
          text: `${taskDone(t) ? 100 : t.percentComplete}%`,
          bar: (taskDone(t) ? 100 : t.percentComplete) / 100,
        },
      ];
    });
  return appendixTable(
    { options, project, data },
    "plan",
    `Full task list: ${plural(tasks.length, "task")}`,
    {
      lines: 1,
      columns: [
        { label: "Task", w: 5 },
        { label: "Group", w: 2.4 },
        { label: "Assigned to", w: 2.8 },
        { label: "Start", w: 1 },
        { label: "Finish", w: 1 },
        { label: "Complete", w: 1.6 },
      ],
      rows,
    },
  );
}

function milestones(make: Make): BuiltSection {
  const o = make.data.overview;
  if (!o?.milestones.length) return NONE;
  const stats = scheduleStats(o.milestones, o.today);
  const open = o.milestones
    .filter((m) => !m.actualDate)
    .sort((a, b) => byDate(a.forecastDate, b.forecastDate));
  const done = o.milestones
    .filter((m) => m.actualDate)
    .sort((a, b) => byDate(b.actualDate, a.actualDate));
  const ordered = [...open, ...done];
  const late = open.filter((m) => slipOf(m.slipBand).band !== "on_time");
  const next = open[0];
  const headline = !open.length
    ? `All ${plural(stats.total, "milestone")} delivered`
    : late.length
      ? `${late.length} of ${plural(open.length, "open milestone")} ${late.length === 1 ? "is" : "are"} forecast late, next is ${clip(next?.title ?? "", 60)} on ${dayMonth(next?.forecastDate)}`
      : `${open.length === 1 ? "The open milestone is" : `All ${open.length} open milestones are`} forecast on time, next is ${clip(next?.title ?? "", 60)} on ${dayMonth(next?.forecastDate)}`;
  const row = (m: (typeof ordered)[number]): Cell[] => {
    const slip = slipOf(m.slipBand);
    const rag: Rag = slip.band === "on_time" ? "green" : slip.band === "severe" ? "red" : "amber";
    const overdue = isOverdue(m, o.today);
    const days = m.slipDays ?? 0;
    return [
      { text: m.title, bold: true },
      phaseLabel(m.phaseName) || "—",
      fullDate(m.baselineDate),
      fullDate(m.actualDate ?? m.forecastDate),
      { text: days > 0 ? `${plural(days, "day")} late` : "On time", rag },
      m.actualDate
        ? { text: "Delivered", tone: "good" }
        : overdue
          ? { text: "Overdue", tone: "bad" }
          : "Open",
    ];
  };
  const columns: TableBlock["columns"] = [
    { label: "Milestone", w: 5 },
    { label: "Phase", w: 2.4 },
    { label: "Baseline", w: 1.6 },
    { label: "Latest date", w: 2.2 },
    { label: "Slip", w: 2 },
    { label: "Status", w: 1.3 },
  ];
  const max = 8;
  return {
    main: [
      slide(
        make,
        "milestones",
        headline,
        {
          kpis: [
            { value: `${stats.delivered} of ${stats.total}`, label: "delivered" },
            {
              value: stats.hitBaseline === null ? "—" : `${stats.hitBaseline}%`,
              label: "of those delivered on time",
            },
            { value: String(stats.dueNext30), label: "due in the next 30 days" },
            {
              value: String(stats.overdue),
              label: "overdue",
              tone: stats.overdue ? "bad" : undefined,
            },
          ],
          left: {
            type: "table",
            lines: 1,
            columns,
            rows: ordered.slice(0, max).map(row),
            note: more(ordered.length, max),
          },
        },
        { status: make.project.dimensions.schedule },
      ),
    ],
    appendix:
      ordered.length > max
        ? appendixTable(make, "milestones", `All ${ordered.length} milestones`, {
            lines: 1,
            columns,
            rows: ordered.map(row),
          })
        : [],
  };
}

const EVIDENCE: Record<string, Health> = {
  Green: "On Track",
  Amber: "At Risk",
  Red: "Off Track",
};
const units = (value: number) => String(Math.round(value * 10) / 10);

function sprints(make: Make): BuiltSection {
  const s = make.data.sprints;
  if (!s) return NONE;
  const f = s.forecast?.forecast ?? null;
  const burnup = f ? (s.forecast?.burnup ?? []) : [];
  const b = s.burndown?.rows.length ? s.burndown : null;
  if (!burnup.length && !b) return NONE;
  const left: ChartBlock | null = burnup.length
    ? {
        type: "chart",
        title: `Burn-up (${s.unit})`,
        chart: "line",
        labels: burnup.map((p) => dayMonth(p.date)),
        format: "#,##0",
        series: [
          { name: "Plan", values: burnup.map((p) => p.planned), colour: "grey", dash: true },
          { name: "Scope", values: burnup.map((p) => p.scope ?? null), colour: "navy" },
          { name: "Done", values: burnup.map((p) => p.done ?? null), colour: "accent" },
          {
            name: "Forecast",
            values: burnup.map((p) => p.forecast ?? null),
            colour: "accent",
            dash: true,
          },
        ],
      }
    : null;
  const right: ChartBlock | null = b
    ? {
        type: "chart",
        title: `Burn-down: ${b.name}`,
        chart: "line",
        labels: b.rows.map((r) => dayMonth(r.day)),
        format: "#,##0",
        series: [
          { name: "Ideal", values: b.rows.map((r) => r.ideal), colour: "grey", dash: true },
          { name: "Remaining", values: b.rows.map((r) => r.remaining ?? null), colour: "accent" },
        ],
      }
    : null;
  const vs = f?.daysVsBaseline ?? null;
  const headline = f
    ? f.forecastFinishDate
      ? `At the current pace the work finishes on ${fullDate(f.forecastFinishDate)}${
          vs === null
            ? ""
            : vs === 0
              ? ", in line with the baseline"
              : `, ${dayWord(vs)} ${vs > 0 ? "after" : "before"} the baseline`
        }`
      : "At the current pace the remaining work doesn't finish: scope is growing as fast as it is done"
    : b
      ? `${b.name} has ${units(b.remaining)} of ${units(b.committed)} ${s.unit} left and is ${b.forecast.willLand ? "on course to finish on time" : "not on course to finish by " + dayMonth(b.end)}`
      : "";
  const kpis: Kpi[] = [];
  if (f) {
    kpis.push(
      { value: fullDate(f.forecastFinishDate), label: "forecast finish" },
      { value: fullDate(f.baselineEndDate), label: "baseline finish" },
      { value: `${units(f.doneNow)} of ${units(f.scopeNow)}`, label: `${s.unit} done` },
    );
    kpis.push({
      value: `${units(f.velocity)}${f.requiredVelocity === null ? "" : ` / ${units(f.requiredVelocity)}`}`,
      label: f.requiredVelocity === null ? `${s.unit} a sprint` : "velocity now / needed",
    });
  } else if (b)
    kpis.push(
      { value: units(b.committed), label: `${s.unit} committed` },
      { value: units(b.remaining), label: `${s.unit} left` },
      { value: dayMonth(b.end), label: "sprint ends" },
      { value: String(b.forecast.daysLeft), label: "working days left" },
    );
  const [first, second] = [left ?? right, left ? right : null];
  if (!first) return NONE;
  return {
    main: [
      slide(
        make,
        "sprints",
        headline,
        { kpis, left: first, ...(second && { right: second, split: 0.55 }) },
        { status: f ? EVIDENCE[f.evidencedRag] : undefined },
      ),
    ],
    appendix: [],
  };
}

function velocity(make: Make): BuiltSection {
  const s = make.data.sprints;
  if (!s || (!s.velocity.length && !s.blocked.length)) return NONE;
  const rows = s.velocity.slice(-8);
  const last = rows.at(-1);
  const sayDo = last?.sayDo ?? null;
  const pct = sayDo === null ? null : Math.round(sayDo * 100);
  const headline = `${
    last
      ? `The team completes ${units(last.average)} ${s.unit} a sprint on average${pct === null ? "" : ` and delivered ${pct}% of its commitment in ${last.name}`}`
      : "No sprint has closed yet"
  }${s.blocked.length ? `; ${plural(s.blocked.length, "item has", "items have")} been blocked for two weeks or more` : ""}`;
  const table: TableBlock = {
    type: "table",
    title: "Blocked for 10 working days or more",
    lines: 2,
    columns: [
      { label: "Item", w: 5 },
      { label: "Since", w: 1.3 },
      { label: "Days", w: 1, align: "right" },
    ],
    rows: [...s.blocked]
      .sort((a, b) => b.workingDays - a.workingDays)
      .slice(0, HALF_TABLE_ROWS)
      .map((b) => [b.title, dayMonth(b.since), String(b.workingDays)]),
    note:
      s.blocked.length > HALF_TABLE_ROWS
        ? `+${s.blocked.length - HALF_TABLE_ROWS} more not shown`
        : undefined,
  };
  if (!last)
    return { main: [slide(make, "velocity", headline, { kpis: [], left: table })], appendix: [] };
  return {
    main: [
      slide(make, "velocity", headline, {
        kpis: [
          { value: units(last.average), label: `${s.unit} a sprint, on average` },
          { value: pct === null ? "—" : `${pct}%`, label: "of last sprint's commitment" },
          { value: units(last.added), label: `${s.unit} added in last sprint` },
          {
            value: String(s.blocked.length),
            label: "items blocked 10+ days",
            tone: s.blocked.length ? "bad" : undefined,
          },
        ],
        split: s.blocked.length ? 0.6 : 1,
        left: {
          type: "chart",
          title: `Committed and completed (${s.unit})`,
          chart: "bar",
          labels: rows.map((r) => r.name),
          format: "#,##0",
          series: [
            { name: "Committed", values: rows.map((r) => r.committed), colour: "bar" },
            { name: "Completed", values: rows.map((r) => r.completed), colour: "accent" },
          ],
        },
        ...(s.blocked.length && { right: table }),
      }),
    ],
    appendix: [],
  };
}

const DAY = 86_400_000;
/** Booked hours in a calendar month (weekdays only), from hours a week. */
export function hoursInMonth(
  booking: { start: string; end: string; hoursPerWeek: number },
  month: string,
) {
  const from = toIsoDate(booking.start);
  const to = toIsoDate(booking.end);
  if (!from || !to) return 0;
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1;
  const start = Math.max(Date.UTC(y, m, 1) / DAY, dayNumber(from));
  const end = Math.min(Date.UTC(y, m + 1, 0) / DAY, dayNumber(to));
  let days = 0;
  for (let d = start; d <= end; d++) {
    const week = new Date(d * DAY).getUTCDay();
    if (week !== 0 && week !== 6) days++;
  }
  return (days * booking.hoursPerWeek) / 5;
}

function resources(make: Make): BuiltSection {
  const { data, project, options } = make;
  const r = data.resources;
  if (!r) return NONE;
  const team = r.team.filter((t) => t.projectId === project.id);
  const bookings = r.assignments.filter((a) => a.projectId === project.id);
  if (!team.length && !bookings.length) return NONE;
  const people = new Map(r.people.map((p) => [p.id, p]));
  const generics = new Map(r.generics.map((g) => [g.id, g]));
  const y = Number(data.today.slice(0, 4));
  const m = Number(data.today.slice(5, 7)) - 1;
  const months = Array.from({ length: 6 }, (_, i) => {
    const k = y * 12 + m + i;
    return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`;
  });
  // The planning grid's own rule: booked hours across all projects above capacity in a week.
  const monday = new Date(dayNumber(data.today) * DAY);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const weeks = weekStarts(4, monday.toISOString().slice(0, 10).split("-").reverse().join("/"));
  const ids = [...new Set([...bookings.map((b) => b.resourceId), ...team.map((t) => t.personId)])];
  const lines = ids.flatMap((id) => {
    const person = people.get(id);
    const generic = generics.get(id);
    if (!person && !generic) return [];
    const mine = bookings.filter((b) => b.resourceId === id);
    const roles = team.filter((t) => t.personId === id);
    const role =
      roles.map((t) => t.role).join(", ") ||
      mine.find((b) => b.role)?.role ||
      generic?.role ||
      person?.jobTitle ||
      "Team member";
    return [
      {
        name: person?.name ?? "To be filled",
        role,
        unfilled: !person,
        hours: months.map((month) => mine.reduce((sum, b) => sum + hoursInMonth(b, month), 0)),
        over:
          !!person &&
          mine.length > 0 &&
          weeks.some(
            (w) => weeklyAllocation(id, w, r.assignments) > personCapacity(person, w) + 0.05,
          ),
        count: 1,
      },
    ];
  });
  if (!lines.length) return NONE;
  const over = lines.filter((l) => l.over);
  const unfilled = lines.filter((l) => l.unfilled).length;
  const filled = lines.length - unfilled;
  let shown = lines;
  if (options.rolesOnly) {
    const byRole = new Map<string, (typeof lines)[number]>();
    for (const l of lines) {
      const key = `${l.role}|${l.unfilled}`;
      const at = byRole.get(key);
      byRole.set(
        key,
        at
          ? {
              ...at,
              hours: at.hours.map((h, i) => h + (l.hours[i] ?? 0)),
              over: at.over || l.over,
              count: at.count + 1,
            }
          : { ...l },
      );
    }
    shown = [...byRole.values()];
  }
  const total = (l: (typeof lines)[number]) => l.hours.reduce((a, b) => a + b, 0);
  shown = [...shown].sort(
    (a, b) =>
      Number(b.unfilled) - Number(a.unfilled) ||
      total(b) - total(a) ||
      a.role.localeCompare(b.role),
  );
  const peak = Math.max(1, ...shown.flatMap((l) => l.hours));
  const headline = `${plural(filled, "person is", "people are")} allocated to the project${
    unfilled ? `, with ${plural(unfilled, "role")} still to fill` : ""
  }${
    over.length
      ? `; ${!options.rolesOnly && over.length === 1 ? `${over[0]?.name} is` : plural(over.length, "person is", "people are")} booked beyond capacity in the next four weeks`
      : ""
  }`;
  const row = (l: (typeof lines)[number]): Cell[] => [
    options.rolesOnly
      ? { text: `${l.role}${l.count > 1 ? ` (${l.count})` : ""}`, bold: true }
      : { text: l.name, bold: true, ...(l.unfilled && { tone: "warn" as const }) },
    options.rolesOnly ? (l.unfilled ? { text: "To be filled", tone: "warn" } : "Filled") : l.role,
    ...l.hours.map((h): Cell =>
      h ? { text: String(Math.round(h)), shade: h / peak } : { text: "—", tone: "muted" },
    ),
    l.over ? { text: "Overbooked", tone: "bad" } : { text: "—", tone: "muted" },
  ];
  const columns: TableBlock["columns"] = [
    { label: options.rolesOnly ? "Role" : "Person", w: 3 },
    { label: options.rolesOnly ? "Status" : "Role", w: 3 },
    ...months.map((month) => ({ label: monthLabel(month), w: 1, align: "center" as const })),
    { label: "Next 4 weeks", w: 2 },
  ];
  const max = 9;
  return {
    main: [
      slide(
        make,
        "resources",
        headline,
        {
          kpis: [],
          left: {
            type: "table",
            title: "Booked hours by month",
            lines: 1,
            columns,
            rows: shown.slice(0, max).map(row),
            note: more(shown.length, max),
          },
        },
        { status: project.dimensions.effort },
      ),
    ],
    appendix:
      shown.length > max
        ? appendixTable(make, "resources", "Everyone allocated to the project", {
            lines: 1,
            columns,
            rows: shown.map(row),
          })
        : [],
  };
}

function dependencies(make: Make): BuiltSection {
  const d = make.data.dependencies;
  if (!d) return NONE;
  const sort = (items: ResolvedDependency[]) =>
    items
      .filter((i) => i.validation !== "Closed")
      .sort(
        (a, b) =>
          HEALTH_RANK[a.health] - HEALTH_RANK[b.health] || byDate(a.requiredBy, b.requiredBy),
      );
  const need = sort(d.weDependOn);
  const owe = sort(d.dependsOnUs);
  if (!need.length && !owe.length) return NONE;
  const all = [...new Map([...need, ...owe].map((i) => [i.id, i])).values()];
  const off = all.filter((i) => i.health === "Off Track").length;
  const risk = all.filter((i) => i.health === "At Risk").length;
  const waiting = all.filter((i) => i.acceptance.startsWith("Awaiting")).length;
  const headline = `${plural(all.length, "open dependency", "open dependencies")}: ${
    off || risk
      ? [off && `${off} off track`, risk && `${risk} at risk`].filter(Boolean).join(" and ")
      : "none off track or at risk"
  }${waiting ? `; ${waiting} still to be agreed by both sides` : ""}`;
  const what = (i: ResolvedDependency) => flatten(i.description) || i.reference;
  const half = (
    items: ResolvedDependency[],
    title: string,
    side: "giver" | "receiver",
  ): TableBlock => ({
    type: "table",
    title,
    lines: 3,
    columns: [
      { label: "What", w: 4 },
      { label: side === "giver" ? "From" : "For", w: 2.6 },
      { label: "By", w: 1.1 },
      { label: "Status", w: 1.4 },
    ],
    rows: items
      .slice(0, HALF_TABLE_ROWS)
      .map((i) => [
        { text: what(i), bold: true },
        side === "giver" ? i.giverLabel : i.receiverLabel,
        dayMonth(i.requiredBy || null),
        ragCell(i.health),
      ]),
    note: items.length ? more(items.length, HALF_TABLE_ROWS) : "None recorded",
  });
  const overflow = need.length > HALF_TABLE_ROWS || owe.length > HALF_TABLE_ROWS;
  return {
    main: [
      slide(make, "dependencies", headline, {
        kpis: [],
        left: half(need, "What we need from others", "giver"),
        right: half(owe, "What others need from us", "receiver"),
      }),
    ],
    appendix: overflow
      ? appendixTable(make, "dependencies", `All ${all.length} open dependencies`, {
          lines: 3,
          columns: [
            { label: "Ref", w: 1.2 },
            { label: "What", w: 5 },
            { label: "From", w: 3 },
            { label: "For", w: 3 },
            { label: "By", w: 1.3 },
            { label: "Agreed", w: 1.8 },
            { label: "Status", w: 1.4 },
          ],
          rows: all.map((i) => [
            i.reference,
            { text: what(i), bold: true },
            i.giverLabel,
            i.receiverLabel,
            dayMonth(i.requiredBy || null),
            i.acceptance,
            ragCell(i.health),
          ]),
        })
      : [],
  };
}

function raid(make: Make): BuiltSection {
  const { data } = make;
  const o = data.overview;
  if (!o || !data.raid) return NONE;
  const risks = data.raid.risks.filter((r) => r.status !== "Closed");
  const issues = data.raid.issues.filter((i) => i.status !== "Closed");
  if (!risks.length && !issues.length) return NONE;
  const details = new Map<string, RiskItem | IssueItem>(
    [...risks, ...issues].map((x) => [x.id, x]),
  );
  const ranked = rankRaid(o.openRaid, o.riskBands, o.today, 500).filter((r) =>
    details.has(r.item.id),
  );
  const red = ranked.filter((r) => r.level === "red").length;
  const top = ranked[0];
  const headline = `${[
    risks.length && plural(risks.length, "open risk"),
    issues.length && plural(issues.length, "open issue"),
  ]
    .filter(Boolean)
    .join(" and ")}, ${red ? `${red} rated red` : "none rated red"}${
    top ? `; the top one is “${clip(top.item.title, 70)}”` : ""
  }`;
  const owner = (id: string | null | undefined) => (id && data.people.get(id)) || "Unassigned";
  const row = (r: (typeof ranked)[number]): Cell[] => {
    const x = details.get(r.item.id);
    const isRisk = r.item.kind === "risk";
    const plan = x && "response" in x ? x.response : "";
    const text = flatten(x?.description);
    const due = x && "dueDate" in x ? x.dueDate : (x as RiskItem | undefined)?.reviewDate;
    return [
      { text: `${isRisk ? "Risk" : "Issue"}: ${r.item.title}`, bold: true },
      {
        text: isRisk && r.item.score != null ? `${r.word} (${r.item.score})` : r.word,
        rag: r.level,
      },
      [plan, text].filter(Boolean).join(": ") || "—",
      owner(x?.ownerId),
      due ? dayMonth(due) : "—",
    ];
  };
  const columns: TableBlock["columns"] = [
    { label: "Risk or issue", w: 4.8 },
    { label: "Rating", w: 2 },
    { label: "Response", w: 4.8 },
    { label: "Owner", w: 2 },
    { label: "Due", w: 1.1 },
  ];
  const ordered = [...o.riskBands].sort((a, b) => b.minScore - a.minScore);
  const levelOf = (score: number): Rag => {
    const at = ordered.findIndex((b) => score >= b.minScore);
    return at === 0 ? "red" : at === 1 ? "amber" : "green";
  };
  const cells = [5, 4, 3, 2, 1].map((p) =>
    [1, 2, 3, 4, 5].map((i) => {
      const here = risks.filter((r) => r.probability === p && r.impact === i);
      return {
        count: here.length,
        level: levelOf(here.length ? Math.max(...here.map((r) => r.score)) : p * i),
      };
    }),
  );
  const max = HALF_TABLE_ROWS;
  const table: TableBlock = {
    type: "table",
    title: "Highest rated",
    lines: 3,
    columns,
    rows: ranked.slice(0, max).map(row),
    note: more(ranked.length, max),
  };
  return {
    main: [
      slide(
        make,
        "raid",
        headline,
        risks.length
          ? {
              kpis: [],
              split: 0.27,
              left: { type: "heatmap", title: "Open risks", cells },
              right: table,
            }
          : { kpis: [], left: table },
        { status: make.project.dimensions.issue },
      ),
    ],
    appendix:
      ranked.length > max
        ? appendixTable(make, "raid", `All ${ranked.length} open risks and issues`, {
            lines: 3,
            columns,
            rows: ranked.map(row),
          })
        : [],
  };
}

/** Axis labels in thousands or millions, in the organisation's currency. */
const moneyAxis = (symbol: string, top: number) => {
  const unit = `"${symbol.replace(/"/g, "")}"`;
  return top >= 5_000_000
    ? `${unit}#,##0.0,,"m"`
    : top >= 10_000
      ? `${unit}#,##0,"k"`
      : `${unit}#,##0`;
};

function financials(make: Make): BuiltSection {
  const { data, project, options } = make;
  const f = data.financials;
  if (!f || (!f.summary.hasBaseline && !f.values.length)) return NONE;
  const s = f.summary;
  const money = options.money;
  const over = s.eac - s.budget;
  const lines = f.lines
    .map((line) => {
      const values = f.values.filter((v) => v.costLineId === line.id);
      const t = summarise(values, s.actualsThrough);
      return { name: line.name, ...t, over: t.eac - t.budgetPhased, any: values.length > 0 };
    })
    .filter((l) => l.any);
  const driver = [...lines].sort((a, b) => (over > 0 ? b.over - a.over : a.over - b.over))[0];
  const drives =
    driver && lines.length > 1 && driver.budgetPhased && Math.sign(driver.over) === Math.sign(over);
  const headline = !s.hasBaseline
    ? `The forecast cost is ${money(s.eac)}; no budget has been approved yet`
    : Math.round(over) === 0
      ? `The forecast is in line with the ${money(s.budget)} budget`
      : `The forecast is ${money(Math.abs(over))} ${over > 0 ? "over" : "under"} the ${money(s.budget)} budget${drives ? `, driven by ${clip(driver.name, 50)}` : ""}`;
  const months = gridMonths(
    f.values,
    project.startDate,
    project.finishDate,
    s.actualsThrough || data.today,
  ).slice(0, 60);
  const series = monthlySeries(f.values, s.actualsThrough, months);
  const ranked = [...lines].sort((a, b) => Math.abs(b.over) - Math.abs(a.over) || b.eac - a.eac);
  const row = (l: (typeof lines)[number]): Cell[] => [
    { text: l.name, bold: true },
    money(l.budgetPhased),
    money(l.actualToDate),
    money(l.eac),
    {
      text: Math.round(l.over) === 0 ? "—" : signed(l.over, money(l.over)),
      ...(l.over > 0.5 && { tone: "bad" as const }),
    },
  ];
  const columns: TableBlock["columns"] = [
    { label: "Cost line", w: 3.2 },
    { label: "Budget", w: 1.4, align: "right" },
    { label: "Actual", w: 1.4, align: "right" },
    { label: "Forecast", w: 1.6, align: "right" },
    { label: "Variance", w: 1.6, align: "right" },
  ];
  const max = 7;
  const note = [
    more(ranked.length, max),
    s.hasBaseline && Math.abs(s.budgetPhased - s.budget) >= 1
      ? `Cost-line budgets add up to ${money(s.budgetPhased)}, not the approved ${money(s.budget)}`
      : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  return {
    main: [
      slide(
        make,
        "financials",
        headline,
        {
          kpis: [
            { value: s.hasBaseline ? money(s.budget) : "Not set", label: "approved budget" },
            {
              value: money(s.actualToDate),
              label: `spent to ${s.actualsThrough ? monthLabel(s.actualsThrough) : "date"}`,
            },
            { value: money(s.eac), label: "forecast at completion" },
            {
              value: s.hasBaseline ? signed(over, money(over)) : "—",
              label: s.hasBaseline && over < 0 ? "under budget" : "against budget",
              tone: s.hasBaseline && over > 0.5 ? "bad" : undefined,
            },
          ],
          split: 0.48,
          left: {
            type: "chart",
            title: "Cumulative spend",
            chart: "line",
            labels: series.map((p) => monthLabel(p.month)),
            format: moneyAxis(options.currency, Math.max(s.budget, s.eac)),
            series: [
              {
                name: "Budget",
                values: series.map((p) => p.cumulativeBudget),
                colour: "grey",
                dash: true,
              },
              { name: "Actual", values: series.map((p) => p.cumulativeActual), colour: "navy" },
              {
                name: "Forecast",
                values: series.map((p) => p.cumulativeForecast),
                colour: "accent",
                dash: true,
              },
            ],
          },
          right: {
            type: "table",
            title: "By cost line",
            lines: 1,
            columns,
            rows: ranked.slice(0, max).map(row),
            note: note || undefined,
          },
        },
        { status: project.dimensions.financial },
      ),
    ],
    appendix:
      ranked.length > max
        ? appendixTable(make, "financials", `All ${ranked.length} cost lines`, {
            lines: 1,
            columns,
            rows: ranked.map(row),
          })
        : [],
  };
}

function changes(make: Make): BuiltSection {
  const items = make.data.changes ?? [];
  if (!items.length) return NONE;
  const { money } = make.options;
  const rank = { Proposed: 0, Approved: 1, Rejected: 2 } as const;
  const ordered = [...items].sort(
    (a, b) => rank[a.status] - rank[b.status] || b.ref.localeCompare(a.ref),
  );
  const proposed = items.filter((c) => c.status === "Proposed");
  const approved = items.filter((c) => c.status === "Approved");
  const sum = (list: ChangeView[], key: "costImpact" | "scheduleImpactDays") =>
    list.reduce((total, c) => total + (c[key] || 0), 0);
  const impact = (list: ChangeView[]) => {
    const cost = sum(list, "costImpact");
    const days = sum(list, "scheduleImpactDays");
    return `${signed(cost, money(cost))} and ${signed(days, String(days))} ${Math.abs(days) === 1 ? "day" : "days"}`;
  };
  const headline = proposed.length
    ? `${plural(proposed.length, "change is", "changes are")} waiting for a decision, worth ${impact(proposed)} together`
    : approved.length
      ? `${plural(approved.length, "approved change adds", "approved changes add")} ${impact(approved)} to the project`
      : `No change has been approved; ${plural(items.length, "request")} rejected`;
  const row = (c: ChangeView): Cell[] => [
    c.ref,
    { text: c.title, bold: true },
    c.type,
    signed(c.costImpact, money(c.costImpact)),
    `${signed(c.scheduleImpactDays, String(c.scheduleImpactDays))}`,
    c.requestedBy || "—",
    c.status === "Approved"
      ? { text: c.status, tone: "good" }
      : c.status === "Proposed"
        ? { text: c.status, tone: "warn" }
        : { text: c.status, tone: "muted" },
  ];
  const columns: TableBlock["columns"] = [
    { label: "Ref", w: 1.2 },
    { label: "Change", w: 5 },
    { label: "Type", w: 1.6 },
    { label: "Cost", w: 1.4, align: "right" },
    { label: "Days", w: 1, align: "right" },
    { label: "Requested by", w: 2.2 },
    { label: "Status", w: 1.4 },
  ];
  const max = 8;
  const appCost = sum(approved, "costImpact");
  const appDays = sum(approved, "scheduleImpactDays");
  return {
    main: [
      slide(make, "changes", headline, {
        kpis: [
          {
            value: String(proposed.length),
            label: "waiting for a decision",
            tone: proposed.length ? "warn" : undefined,
          },
          { value: String(approved.length), label: "approved" },
          { value: signed(appCost, money(appCost)), label: "approved cost change" },
          { value: signed(appDays, String(appDays)), label: "approved change in days" },
        ],
        left: {
          type: "table",
          lines: 1,
          columns,
          rows: ordered.slice(0, max).map(row),
          note: more(ordered.length, max),
        },
      }),
    ],
    appendix:
      ordered.length > max
        ? appendixTable(make, "changes", `All ${ordered.length} change requests`, {
            lines: 1,
            columns,
            rows: ordered.map(row),
          })
        : [],
  };
}

function benefits(make: Make): BuiltSection {
  const { data, project, options } = make;
  const items = data.benefits ?? [];
  if (!items.length) return NONE;
  const { money } = options;
  const gains = items.filter((b) => b.type === "Benefit");
  const total = (list: BenefitView[]) => ({
    planned: list.reduce((n, b) => n + Math.max(0, b.plannedTotalValue), 0),
    realised: list.reduce((n, b) => n + Math.max(0, b.realisation.realised), 0),
  });
  const cash = total(gains.filter((b) => isCashReleasing(b.classification)));
  const other = total(gains.filter((b) => !isCashReleasing(b.classification)));
  const behind = items.filter(
    (b) => b.realisation.health === "At Risk" || b.realisation.health === "Off Track",
  ).length;
  const overdue = items.filter((b) => b.realisation.measurementOverdue).length;
  const parts = [
    cash.planned ? `${money(cash.realised)} of ${money(cash.planned)} cash-releasing` : "",
    other.planned ? `${money(other.realised)} of ${money(other.planned)} non-cash` : "",
  ].filter(Boolean);
  const headline = parts.length
    ? `${parts.join(" and ")} benefit has been realised so far${behind ? `; ${behind} of ${plural(items.length, "benefit")} ${behind === 1 ? "is" : "are"} behind` : ""}`
    : `${plural(items.length, "benefit")} tracked${behind ? `, ${behind} behind` : ""}`;
  const row = (b: BenefitView): Cell[] => {
    const share = b.enablingProjects.find((l) => l.projectId === project.id)?.attribution;
    const planned = Math.abs(b.plannedTotalValue);
    const done = planned
      ? Math.max(0, Math.min(1, Math.abs(b.realisation.realised) / planned))
      : null;
    return [
      { text: `${b.type === "Disbenefit" ? "Disbenefit: " : ""}${b.title}`, bold: true },
      b.owner || "No owner",
      b.classification,
      planned ? money(planned) : "—",
      done === null ? "—" : { text: `${Math.round(done * 100)}%`, bar: done },
      share === undefined ? "—" : `${share}%`,
      ragCell(b.realisation.health),
    ];
  };
  const ordered = [...items].sort(
    (a, b) =>
      HEALTH_RANK[a.realisation.health] - HEALTH_RANK[b.realisation.health] ||
      Math.abs(b.plannedTotalValue) - Math.abs(a.plannedTotalValue),
  );
  const columns: TableBlock["columns"] = [
    { label: "Benefit", w: 4.4 },
    { label: "Owner", w: 2 },
    { label: "Type", w: 1.9 },
    { label: "Target", w: 1.2, align: "right" },
    { label: "Realised", w: 2 },
    { label: "Project share", w: 1.9, align: "right" },
    { label: "Status", w: 1.3 },
  ];
  const max = 6;
  const note = [
    more(ordered.length, max),
    items.some((b) => b.enablingProjects.length > 1)
      ? "Values are for the whole benefit; “Project share” is this project's part"
      : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  return {
    main: [
      slide(
        make,
        "benefits",
        headline,
        {
          kpis: [
            {
              value: cash.planned ? `${money(cash.realised)} / ${money(cash.planned)}` : "—",
              label: "cash realised / target",
            },
            {
              value: other.planned ? `${money(other.realised)} / ${money(other.planned)}` : "—",
              label: "non-cash realised / target",
            },
            { value: String(items.length), label: "benefits tracked" },
            {
              value: String(overdue),
              label: "measurements overdue",
              tone: overdue ? "bad" : undefined,
            },
          ],
          left: {
            type: "table",
            lines: 2,
            columns,
            rows: ordered.slice(0, max).map(row),
            note: note || undefined,
          },
        },
        { status: project.dimensions.benefit },
      ),
    ],
    appendix:
      ordered.length > max
        ? appendixTable(make, "benefits", `All ${ordered.length} benefits`, {
            lines: 2,
            columns,
            rows: ordered.map(row),
          })
        : [],
  };
}

function lessons(make: Make): BuiltSection {
  const items = make.data.lessons ?? [];
  if (!items.length) return NONE;
  const openActions = (l: LessonView) => l.actions.filter((a) => a.status !== "Done").length;
  const ordered = [...items].sort(
    (a, b) =>
      Number(a.status === "Closed") - Number(b.status === "Closed") ||
      Number(openActions(b) > 0) - Number(openActions(a) > 0) ||
      (toIsoDate(b.date) ?? "").localeCompare(toIsoDate(a.date) ?? ""),
  );
  const worked = items.filter((l) => l.type === "Success").length;
  const actions = items.flatMap((l) => l.actions);
  const open = actions.filter((a) => a.status !== "Done").length;
  const headline = `${plural(items.length, "lesson")} recorded, ${worked} on what worked and ${items.length - worked} on what to change${
    actions.length ? `; ${actions.length - open} of ${plural(actions.length, "action")} done` : ""
  }`;
  const row = (l: LessonView): Cell[] => {
    const n = openActions(l);
    return [
      l.type === "Success" ? { text: "Worked", tone: "good" } : { text: "To change", tone: "warn" },
      { text: flatten(l.summary), bold: true },
      flatten(l.recommendation) || "—",
      l.actions.length
        ? `${l.actions.length - n} of ${l.actions.length} done`
        : { text: "No action", tone: "muted" },
    ];
  };
  const columns: TableBlock["columns"] = [
    { label: "", w: 1.2 },
    { label: "Lesson", w: 5 },
    { label: "Recommendation", w: 5 },
    { label: "Actions", w: 1.4 },
  ];
  const max = 8;
  return {
    main: [
      slide(make, "lessons", headline, {
        kpis: [],
        left: {
          type: "table",
          lines: 2,
          columns,
          rows: ordered.slice(0, max).map(row),
          note: more(ordered.length, max),
        },
      }),
    ],
    appendix:
      ordered.length > max
        ? appendixTable(make, "lessons", `All ${ordered.length} lessons`, {
            lines: 2,
            columns,
            rows: ordered.map(row),
          })
        : [],
  };
}

function next(make: Make): BuiltSection {
  const { data } = make;
  const today = dayNumber(data.today);
  const upcoming = (data.overview?.milestones ?? []).filter(
    (m) => !m.actualDate && m.forecastDate && dayNumber(m.forecastDate) - today <= UPCOMING_DAYS,
  );
  const actions = [
    ...(data.decisions ?? []).flatMap((d) => d.actions),
    ...(data.lessons ?? []).flatMap((l) => l.actions),
  ].filter((a) => a.status !== "Done");
  const items = [
    ...upcoming.map((m) => ({
      kind: "Milestone",
      text: m.title,
      owner: "",
      due: m.forecastDate as string,
    })),
    ...actions.map((a) => ({
      kind: "Action",
      text: flatten(a.description),
      owner: a.owner,
      due: a.dueDate ?? "",
    })),
  ].sort((a, b) => byDate(a.due, b.due));
  const planned = lineList(data.overview?.latestReport?.planned);
  if (!items.length && !planned.length) return NONE;
  const first = [...upcoming]
    .sort((a, b) => byDate(a.forecastDate, b.forecastDate))
    .find((m) => m.forecastDate >= data.today);
  const overdue = items.filter((i) => i.due && i.due.slice(0, 10) < data.today).length;
  const headline = `${
    first
      ? `Next up is ${clip(first.title, 60)} on ${dayMonth(first.forecastDate)}`
      : `No milestone is due in the next ${UPCOMING_DAYS} days`
  }${actions.length ? `; ${plural(actions.length, "action is", "actions are")} open` : ""}${overdue ? `, and ${plural(overdue, "item is", "items are")} overdue` : ""}`;
  const max = 7;
  const row = (i: (typeof items)[number]): Cell[] => {
    const late = !!i.due && i.due.slice(0, 10) < data.today;
    return [
      { text: i.text, bold: true },
      i.kind,
      i.owner || "—",
      { text: i.due ? dayMonth(i.due) : "—", ...(late && { tone: "bad" as const }) },
    ];
  };
  const columns: TableBlock["columns"] = [
    { label: "What", w: 5 },
    { label: "Type", w: 1.4 },
    { label: "Owner", w: 2 },
    { label: "Due", w: 1 },
  ];
  return {
    main: [
      slide(make, "next", headline, {
        kpis: [],
        split: 0.4,
        left: {
          type: "list",
          title: "Planned next",
          items: planned,
          empty: "Nothing recorded in the last highlight report",
        },
        right: {
          type: "table",
          title: `Milestones in the next ${UPCOMING_DAYS} days, and open actions`,
          lines: 2,
          columns,
          rows: items.slice(0, max).map(row),
          note: items.length ? more(items.length, max) : "None",
        },
      }),
    ],
    appendix:
      items.length > max
        ? appendixTable(make, "next", `All ${items.length} upcoming milestones and open actions`, {
            lines: 2,
            columns,
            rows: items.map(row),
          })
        : [],
  };
}

const BUILD: Record<SectionKey, (make: Make) => BuiltSection> = {
  decisions,
  progress,
  plan,
  milestones,
  sprints,
  velocity,
  resources,
  dependencies,
  raid,
  financials,
  changes,
  benefits,
  lessons,
  next,
};

/** Every section's slides; a section with nothing to show has no main slide. */
export function buildSections(
  options: BoardDeckOptions,
  project: ProjectInput,
  data: BoardDeckData,
): Record<SectionKey, BuiltSection> {
  const make = { options, project, data };
  return Object.fromEntries(SECTIONS.map(({ key }) => [key, BUILD[key](make)])) as Record<
    SectionKey,
    BuiltSection
  >;
}

export interface BoardDeckChoice {
  sections: ReadonlySet<SectionKey>;
  /** The full lists behind shortened tables. */
  appendix: boolean;
  /** Every task, in the appendix. */
  taskList: boolean;
  /** Edited headlines by slide id. */
  headlines: Readonly<Record<string, string>>;
}

/** The executive summary: the one-page project slide, with every pending decision. */
export function buildSummary(
  options: BoardDeckOptions,
  project: ProjectInput,
  data: BoardDeckData,
): BoardSlide {
  const pending = pendingDecisions(data).map((d) => ({
    text: `${d.reference} ${d.title}`,
    neededBy: d.neededBy || null,
  }));
  // Free text from the report carries no needed-by date; linked decisions are already pending.
  const linked = new Set(
    (data.overview?.latestReport?.decisions ?? []).map(
      (d) => `${d.ref ? `${d.ref} ` : ""}${d.title}`,
    ),
  );
  const free = project.decisions.filter((d) => !linked.has(d.text));
  const s = buildProjectSlide(options, {
    ...project,
    decisions: data.decisions ? [...free, ...pending] : project.decisions,
  });
  return {
    ...s,
    id: "summary",
    header: { ...s.header, tracker: trackerLine(options, project.name, "Executive summary") },
  };
}

/** The whole deck in board order: cover, executive summary, sections, then the appendix. */
export function buildBoardDeck(
  options: BoardDeckOptions,
  project: ProjectInput,
  data: BoardDeckData,
  choice: BoardDeckChoice,
): BoardDeck {
  const built = buildSections(options, project, data);
  const picked = SECTIONS.filter(({ key }) => choice.sections.has(key)).map(
    ({ key }) => built[key],
  );
  const appendix = choice.appendix ? picked.flatMap((s) => s.appendix) : [];
  const main = picked.flatMap((s) => s.main);
  const slides: DeckSlide[] = [
    buildCover(options),
    buildSummary(options, project, data),
    ...(choice.appendix ? main : main.map(withoutAppendixNote)),
    ...appendix,
    ...(choice.taskList ? taskAppendix(options, project, data) : []),
  ];
  return {
    title: options.title,
    logo: options.logo,
    slides: slides.map((s) => {
      const headline = "header" in s ? choice.headlines[s.id]?.trim() : undefined;
      return headline && "header" in s ? { ...s, header: { ...s.header, headline } } : s;
    }),
  };
}

/** With the appendix left out, "more in the appendix" points to ORMO instead. */
function withoutAppendixNote(s: SectionSlide): SectionSlide {
  const fix = <B extends Block>(block: B): B =>
    block.type === "table" && block.note
      ? { ...block, note: block.note.replace("more in the appendix", "more in ORMO") }
      : block;
  return { ...s, left: fix(s.left), ...(s.right && { right: fix(s.right) }) };
}
