// NHS-6 clinical safety blocks (docs/nhs-module-plan.md § NHS-6 item 7):
// clinical_hazards_by_rating (open and mitigated hazards by current rating, overall and per
// project), clinical_hazards_over_threshold (hazards above their project's acceptable rating,
// worst first) and clinical_safety_status (each project's standard, CSO, safety case and CRMP,
// hazards, go-live and readiness). Shaping is in SQL (private.rb_clinical_*, migration
// 20261129204000_nhs_6_clinical_safety); these only render. Owned by the 'clinical_safety' module
// (lib/modules.ts reportBlocks) and partner-unsafe (private.partner_unsafe_blocks). Ratings carry
// their band label, never colour alone.
import { z } from "zod";
import { registerBlock } from "../registry";
import { BlockNote, Empty, Stat, Table, useReportFormat } from "../primitives";
import type { RenderContext, ScopeLevel } from "../types";

const SCOPES: ScopeLevel[] = ["project", "programme", "portfolio", "custom", "collection"];

const STANDARD_TEXT: Record<string, string> = {
  dcb0129: "DCB0129",
  dcb0160: "DCB0160",
  both: "DCB0129 and DCB0160",
};
const STATUS_TEXT: Record<string, string> = {
  open: "Open",
  mitigated: "Mitigated",
  transferred: "Transferred",
  closed: "Closed",
  draft: "draft",
  in_review: "awaiting sign-off",
  approved: "approved",
  rejected: "rejected",
  superseded: "superseded",
};

interface DocSummary {
  approved_version: number | null;
  latest_version: number | null;
  latest_status: string | null;
}

/** "v2 approved", "v3 awaiting sign-off (v2 approved)", "Not started". Pure. */
export function documentText(d: DocSummary | null | undefined): string {
  if (!d || !d.latest_version) return "Not started";
  const latest =
    `v${d.latest_version} ${STATUS_TEXT[d.latest_status ?? ""] ?? d.latest_status ?? ""}`.trim();
  if (d.approved_version && d.approved_version !== d.latest_version)
    return `${latest} (v${d.approved_version} approved)`;
  return latest;
}

/** "5 · Unacceptable: stop" (the band label already starts with the rating). */
export const ratingText = (rating: number | null | undefined, band?: string | null) =>
  rating === null || rating === undefined ? "Not rated" : band ? band : String(rating);

function Swatch({ colour }: { colour: string | null | undefined }) {
  return (
    <span
      aria-hidden
      className="mr-1.5 inline-block size-2.5 rounded-full align-middle"
      style={{ backgroundColor: colour ?? "#6b7280", printColorAdjust: "exact" }}
    />
  );
}

// ------------------------------------------------------------ clinical_hazards_by_rating

export interface ByRatingData {
  total: number;
  over_threshold: number;
  ratings: { rating: number; label: string | null; colour: string | null; count: number }[];
  projects: {
    project_id: string;
    project: string;
    total: number;
    over_threshold: number;
    counts: Record<string, number> | null;
  }[];
}

const byRatingSchema = z.object({ include_closed: z.boolean().default(false) });

function HazardsByRatingBlock({
  data,
}: {
  data: ByRatingData;
  config: z.infer<typeof byRatingSchema>;
  ctx: RenderContext;
}) {
  if (!data.total) return <Empty>No open or mitigated hazards on these projects.</Empty>;
  const max = Math.max(1, ...data.ratings.map((r) => r.count));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Open or mitigated hazards" value={data.total} />
        <Stat
          label="Above the acceptable rating"
          value={data.over_threshold}
          tone={data.over_threshold > 0 ? "bad" : "good"}
        />
      </div>
      <ul className="space-y-1.5" aria-label="Hazards by clinical risk rating">
        {[...data.ratings].reverse().map((r) => (
          <li
            key={r.rating}
            className="grid grid-cols-[minmax(0,16rem)_1fr_2.5rem] items-center gap-2 text-sm"
          >
            <span className="truncate" title={r.label ?? undefined}>
              <Swatch colour={r.colour} />
              {r.label ?? `Rating ${r.rating}`}
            </span>
            <span className="h-2.5 rounded bg-muted">
              <span
                className="block h-2.5 rounded"
                style={{
                  width: `${(r.count / max) * 100}%`,
                  backgroundColor: r.colour ?? "#6b7280",
                  printColorAdjust: "exact",
                }}
              />
            </span>
            <span className="text-right tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
      {data.projects.length > 1 && (
        <Table
          caption="Hazards by project and rating"
          rows={data.projects}
          rowKey={(row) => row.project_id}
          cols={[
            { key: "project", header: "Project", cell: (row) => row.project },
            ...[5, 4, 3, 2, 1].map((n) => ({
              key: `r${n}`,
              header: `Rating ${n}`,
              cell: (row: ByRatingData["projects"][number]) => row.counts?.[String(n)] ?? 0,
            })),
            { key: "over", header: "Above acceptable", cell: (row) => row.over_threshold },
          ]}
        />
      )}
    </div>
  );
}

export const _clinical_hazards_by_rating = registerBlock({
  key: "clinical_hazards_by_rating",
  version: 1,
  name: "Clinical hazards by rating",
  category: "assurance",
  description:
    "Open and mitigated clinical safety hazards by clinical risk rating (residual, else initial), overall and by project.",
  supportedScopes: SCOPES,
  perEntity: false,
  configSchema: byRatingSchema,
  defaultConfig: { include_closed: false },
  Renderer: HazardsByRatingBlock,
  partnerSafe: false,
  phase: 4,
});

// ------------------------------------------------------- clinical_hazards_over_threshold

export interface OverThresholdRow {
  id: string;
  project: string;
  ref: string;
  title: string;
  status: string;
  rating: number;
  band: string | null;
  colour: string | null;
  acceptable: number;
  owner: string | null;
  controls_total: number;
  controls_done: number;
  reviewed_on: string | null;
  is_sample: boolean;
}
export interface OverThresholdData {
  count: number;
  rows: OverThresholdRow[];
}

const overSchema = z.object({ limit: z.number().int().min(1).max(100).default(20) });

function HazardsOverThresholdBlock({
  data,
}: {
  data: OverThresholdData;
  config: z.infer<typeof overSchema>;
  ctx: RenderContext;
}) {
  const f = useReportFormat();
  if (!data.count) return <Empty>No open hazard is above its project's acceptable rating.</Empty>;
  return (
    <div className="space-y-3">
      <Table
        caption="Hazards above the acceptable rating, worst first"
        rows={data.rows}
        rowKey={(row) => row.id}
        cols={[
          { key: "project", header: "Project", cell: (row) => row.project },
          {
            key: "hazard",
            header: "Hazard",
            cell: (row) => (
              <span>
                <span className="text-muted-foreground">{row.ref} · </span>
                {row.title}
                {row.is_sample && (
                  <span className="ml-1 text-xs text-muted-foreground">(sample)</span>
                )}
              </span>
            ),
          },
          {
            key: "rating",
            header: "Rating",
            cell: (row) => (
              <span>
                <Swatch colour={row.colour} />
                {ratingText(row.rating, row.band)}
                <span className="block text-xs text-muted-foreground">
                  acceptable up to {row.acceptable}
                </span>
              </span>
            ),
          },
          { key: "status", header: "Status", cell: (row) => STATUS_TEXT[row.status] ?? row.status },
          {
            key: "controls",
            header: "Controls",
            cell: (row) =>
              row.controls_total
                ? `${row.controls_done} of ${row.controls_total} in place`
                : "None",
          },
          { key: "owner", header: "Owner", cell: (row) => row.owner ?? "Not set" },
          {
            key: "reviewed",
            header: "Reviewed",
            cell: (row) => (row.reviewed_on ? f.date(row.reviewed_on) : "—"),
          },
        ]}
      />
      {data.count > data.rows.length && (
        <BlockNote>
          Showing {data.rows.length} of {data.count}.
        </BlockNote>
      )}
    </div>
  );
}

export const _clinical_hazards_over_threshold = registerBlock({
  key: "clinical_hazards_over_threshold",
  version: 1,
  name: "Clinical hazards above acceptable",
  category: "assurance",
  description:
    "Open and mitigated clinical safety hazards rated above their project's acceptable rating, worst first, with owners and controls.",
  supportedScopes: SCOPES,
  perEntity: false,
  configSchema: overSchema,
  defaultConfig: { limit: 20 },
  Renderer: HazardsOverThresholdBlock,
  partnerSafe: false,
  phase: 4,
});

// ---------------------------------------------------------------- clinical_safety_status

export interface SafetyStatusRow {
  project_id: string;
  project: string;
  standard: string;
  cso: string | null;
  safety_case: DocSummary | null;
  crmp: DocSummary | null;
  open_hazards: number;
  over_threshold: number;
  worst_rating: number | null;
  acceptable: number;
  go_live: string | null;
  go_live_forecast: string | null;
  go_live_actual: string | null;
  ready: boolean;
  blockers: string[];
  is_sample: boolean;
}
export interface SafetyStatusData {
  total: number;
  ready: number;
  gate_phase_on: boolean;
  rows: SafetyStatusRow[];
}

const statusSchema = z.object({});

function SafetyStatusBlock({
  data,
}: {
  data: SafetyStatusData;
  config: z.infer<typeof statusSchema>;
  ctx: RenderContext;
}) {
  const f = useReportFormat();
  if (!data.total) return <Empty>No projects in scope have clinical safety set up.</Empty>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Projects with clinical safety" value={data.total} />
        <Stat
          label="Ready for go-live"
          value={data.ready}
          note={`of ${data.total}`}
          tone={data.ready === data.total ? "good" : "warn"}
        />
      </div>
      <Table
        caption="Clinical safety by project, not ready first"
        rows={data.rows}
        rowKey={(row) => row.project_id}
        cols={[
          {
            key: "project",
            header: "Project",
            cell: (row) => (
              <span>
                {row.project}
                <span className="block text-xs text-muted-foreground">
                  {STANDARD_TEXT[row.standard] ?? row.standard}
                  {row.cso ? ` · CSO ${row.cso}` : ""}
                </span>
              </span>
            ),
          },
          {
            key: "safety_case",
            header: "Safety case",
            cell: (row) => documentText(row.safety_case),
          },
          { key: "crmp", header: "CRMP", cell: (row) => documentText(row.crmp) },
          {
            key: "hazards",
            header: "Hazards",
            cell: (row) => (
              <span>
                {row.open_hazards} open
                {row.over_threshold > 0 && (
                  <span className="block text-xs font-semibold text-health-bad-foreground">
                    {row.over_threshold} above {row.acceptable}
                  </span>
                )}
              </span>
            ),
          },
          {
            key: "go_live",
            header: "Go-live",
            cell: (row) =>
              row.go_live_actual
                ? `Live ${f.date(row.go_live_actual)}`
                : row.go_live_forecast
                  ? f.date(row.go_live_forecast)
                  : "Not set",
          },
          {
            key: "ready",
            header: "Ready",
            cell: (row) =>
              row.ready ? (
                "Ready"
              ) : (
                <span>
                  Not ready
                  <span className="block text-xs text-muted-foreground">
                    {row.blockers.join(" ")}
                  </span>
                </span>
              ),
          },
        ]}
      />
    </div>
  );
}

export const _clinical_safety_status = registerBlock({
  key: "clinical_safety_status",
  version: 1,
  name: "Clinical safety status",
  category: "assurance",
  description:
    "Each project's clinical safety: standard, CSO, safety case and CRMP sign-off, hazards above acceptable, go-live and readiness.",
  supportedScopes: SCOPES,
  perEntity: false,
  configSchema: statusSchema,
  defaultConfig: {},
  Renderer: SafetyStatusBlock,
  partnerSafe: false,
  phase: 4,
});
