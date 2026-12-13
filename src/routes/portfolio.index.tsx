import { createFileRoute, Link } from "@tanstack/react-router";
import { HealthUpdating } from "@/components/health-updating";
import { useHealthComputedAt } from "@/hooks/use-health-refresh";
import { useEffect, useMemo, useState } from "react";
import { AutoBreadcrumbs } from "@/components/section-nav";
import { BoardWorkspace, type BoardColumn, type BoardRow } from "@/components/board-workspace";
import { useSampleAdornment } from "@/components/sample-badge";
import { ChartCard, LegendItem } from "@/components/charts/chart-card";
import { BulletChart, SegmentedBar, SortedBars, StatStrip } from "@/components/charts/primitives";
import { ManagePortfoliosButton, StateBadge } from "@/components/entity-management";
import { SummarySlideButton } from "@/features/board-slides/SummarySlideButton";
import { ArchivedWorkspaceBadge } from "@/components/workspace-badge";
import { SampleBadge } from "@/components/sample-badge";
import { useWorkspaces } from "@/hooks/use-workspaces";
import { StatusBar } from "@/components/overview/status-bar";
import { HeroPanel } from "@/components/overview/hero-panel";
import { SummaryStrip } from "@/components/overview/summary-strip";
import { ProgressChart, ProgressChartSkeleton } from "@/components/overview/progress-chart";
import { ProgrammeStrip } from "@/components/overview/programme-strip";
import { ProjectWatchlist } from "@/components/overview/project-watchlist";
import { SignalsList } from "@/components/overview/signals-list";
import { MilestoneSlippage } from "@/components/overview/milestone-slippage";
import { MilestoneDeliveryProfile } from "@/components/overview/milestone-delivery-profile";
import { HealthByDimension } from "@/components/overview/health-by-dimension";
import { usePathway } from "@/hooks/use-pathway";
import { usePortfolioOverviewData } from "@/hooks/use-progress-chart";
import type { Health } from "@/data/types";
import {
  buildProgrammeCards,
  buildSignals,
  buildWatchlist,
  type WatchSort,
} from "@/services/overview-panels";
import { useSettings } from "@/services/settings";
import { buildProgressChart, type ChartRange } from "@/services/progress-chart";
import { chartRanges } from "@/services/forecast-ranges";
import { useForecastRanges } from "@/hooks/use-forecast-ranges";
import { StatusBarSlot, TopBand } from "@/components/shell-slots";
import { HealthPill } from "@/components/health-pill";
import { PageSkeleton, QueryState } from "@/components/query-state";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { RollupFinancials } from "@/components/rollup-financials";
import { Switch } from "@/components/ui/switch";
import { usePortfolioOverview } from "@/hooks/use-hierarchy";
import { useAssurance } from "@/hooks/use-assurance";
import { useFinancialPeriods } from "@/hooks/use-financials";
import { useFormat } from "@/lib/format";
import { todayIso } from "@/lib/today";
import {
  activeOnly,
  openOnly,
  getPortfolioHeadlines,
  getProgrammeFinancials,
  getProgrammeRollups,
  getRag,
  ragSegments,
  type FinancialRow,
  type PortfolioOverview,
} from "@/services/analytics";
import { reportGapCounts } from "@/services/assurance";
import { useGovernance } from "@/hooks/use-governance";
import { dataAsOf, getSummaryMetrics, periodStatus } from "@/services/overview";
export const Route = createFileRoute("/portfolio/")({
  head: () => ({
    meta: [
      { title: "Portfolio Overview — ORMO PMO" },
      { name: "description", content: "Portfolio health, delivery and financial overview." },
      { property: "og:title", content: "Portfolio Overview — ORMO PMO" },
      {
        property: "og:description",
        content: "Portfolio health, delivery and financial overview.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    programme?: string | undefined;
    open?: string | undefined;
    portfolio?: string | undefined;
  } => ({
    programme:
      typeof search["programme"] === "string" && search["programme"]
        ? search["programme"]
        : undefined,
    // Expanded rows of "Projects by programme", as project codes: ?open=ARB,ACA
    open: typeof search["open"] === "string" && search["open"] ? search["open"] : undefined,
    // Opens a given portfolio, e.g. from a board slide's "Open portfolio in ORMO" link; it is
    // remembered as the current portfolio and then dropped from the address.
    portfolio:
      typeof search["portfolio"] === "string" && search["portfolio"]
        ? search["portfolio"]
        : undefined,
  }),
  component: PortfolioPage,
});

const columns: BoardColumn[] = [
  { key: "title", label: "Programme", type: "text", summary: "count", width: 300 },
  { key: "status", label: "Health", type: "status", summary: "rag" },
  { key: "people", label: "Manager", type: "people" },
  { key: "number", label: "Projects", type: "number", summary: "sum" },
  { key: "budget", label: "Budget", type: "number", summary: "sum" },
  { key: "forecast", label: "Forecast", type: "number", summary: "sum" },
  { key: "formula", label: "RAG mix", type: "formula" },
];

function PortfolioPage() {
  const { portfolio, portfolios, select } = useCurrentPortfolio();
  const { portfolio: portfolioParam } = Route.useSearch();
  const navigate = Route.useNavigate();
  useEffect(() => {
    if (!portfolioParam || !portfolios.data) return;
    if (portfolios.data.some((item) => item.id === portfolioParam)) select(portfolioParam);
    void navigate({ search: (prev) => ({ ...prev, portfolio: undefined }), replace: true });
  }, [portfolioParam, portfolios.data, select, navigate]);
  const overview = usePortfolioOverview(portfolio?.id);
  const archivedWorkspaces = new Set(
    (useWorkspaces().data ?? []).filter((item) => item.archivedAt).map((item) => item.id),
  );
  if (!portfolio)
    return (
      <div className="space-y-6">
        <AutoBreadcrumbs />
        <QueryState query={portfolios}>
          {(items) =>
            items.length ? (
              <PageSkeleton />
            ) : (
              <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
                <p>No portfolios yet. A portfolio holds your programmes and projects.</p>
                <div className="mt-4 flex justify-center">
                  <ManagePortfoliosButton />
                </div>
              </div>
            )
          }
        </QueryState>
      </div>
    );
  return (
    <div className="space-y-6">
      <QueryState query={overview}>
        {(data) => (
          <PortfolioBody
            data={data}
            switcher={
              (portfolios.data?.length ?? 0) > 1 ? (
                <select
                  aria-label="Portfolio"
                  className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                  value={portfolio.id}
                  onChange={(event) => select(event.target.value)}
                >
                  {portfolios.data?.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {archivedWorkspaces.has(item.workspaceId) ? " (archived workspace)" : ""}
                    </option>
                  ))}
                </select>
              ) : null
            }
          />
        )}
      </QueryState>
    </div>
  );
}

function PortfolioBody({
  data: full,
  switcher,
}: {
  data: PortfolioOverview;
  switcher: React.ReactNode;
}) {
  const { programme: programmeParam } = Route.useSearch();
  const sampleChip = useSampleAdornment("programme");
  const selectedProgramme = full.programmes.some((item) => item.id === programmeParam)
    ? (programmeParam ?? null)
    : null;
  // The programme strip filters everything below it (spec §3.4).
  const data = useMemo<PortfolioOverview>(() => {
    if (!selectedProgramme) return full;
    const ids = new Set(
      full.projects.filter((p) => p.programmeId === selectedProgramme).map((p) => p.id),
    );
    return {
      ...full,
      programmes: full.programmes.filter((item) => item.id === selectedProgramme),
      projects: full.projects.filter((p) => ids.has(p.id)),
      milestones: full.milestones.filter((m) => ids.has(m.projectId)),
      projectHistory: full.projectHistory.filter((row) => ids.has(row.projectId)),
    };
  }, [full, selectedProgramme]);
  const format = useFormat();
  const money = format.compact;
  const { portfolio, programmes, projects, milestones: allMilestones } = data;
  const active = useMemo(() => activeOnly(projects), [projects]);
  const headlines = useMemo(
    () => getPortfolioHeadlines(active, data.history),
    [active, data.history],
  );
  const financials = useMemo(
    () => getProgrammeFinancials(programmes, active),
    [programmes, active],
  );
  const rollups = useMemo(
    () => getProgrammeRollups(programmes, projects, allMilestones),
    [programmes, projects, allMilestones],
  );
  const [includeInactiveFinancials, setIncludeInactiveFinancials] = useState(false);

  const rows: BoardRow[] = programmes.map((programme) => {
    const items = openOnly(projects).filter((project) => project.programmeId === programme.id);
    const rag = getRag(items);
    return {
      id: programme.id,
      title: programme.name,
      status: programme.health,
      people: [programme.managerName],
      number: items.length,
      budget: items.reduce((sum, item) => sum + item.budget, 0),
      forecast: items.reduce((sum, item) => sum + item.forecast, 0),
      formula: `${rag.green} green · ${rag.amber} amber · ${rag.red} red`,
      group: programme.health,
    };
  });

  const variance = headlines.forecast - headlines.budget;
  return (
    <div className="space-y-6">
      <OverviewBand data={full} switcher={switcher} programmeId={selectedProgramme} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Financial summary</h2>
            <p className="text-sm text-muted-foreground">
              {includeInactiveFinancials
                ? "Includes active, proposed, on-hold and closed projects."
                : "Active projects only, matching the summary strip above."}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Switch
              checked={includeInactiveFinancials}
              onCheckedChange={setIncludeInactiveFinancials}
              aria-label="Include proposed and closed projects"
            />
            Include proposed and closed
          </label>
        </div>
        <RollupFinancials
          scope={{ portfolioId: portfolio.id }}
          breakdown={false}
          projectIds={
            includeInactiveFinancials
              ? projects.map((project) => project.id)
              : active.map((project) => project.id)
          }
        />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-8"
          title="Budget, spend and forecast by programme"
          subtitle="Ordered by forecast overspend"
          info="The bar is spend to date, the coloured marker is the current forecast and the dark rule is the approved budget. A marker to the right of the rule is an overspend."
          legend={
            <>
              <LegendItem colour="var(--viz-cat-1)" label="Spend to date" />
              <LegendItem colour="var(--viz-cat-3)" label="Forecast" shape="line" />
              <LegendItem colour="var(--viz-ink)" label="Approved budget" shape="line" />
              <LegendItem colour="var(--viz-critical)" label="Forecast over budget" shape="line" />
            </>
          }
          csv={{
            name: "portfolio-financials",
            columns: ["Programme", "Spend to date", "Forecast", "Budget", "Variance"],
            rows: financials.map((row) => [
              row.label,
              row.actual,
              row.forecast,
              row.target,
              row.forecast - row.target,
            ]),
          }}
          footer={
            <StatStrip
              items={[
                { label: "Approved budget", value: money(headlines.budget) },
                { label: "Forecast at completion", value: money(headlines.forecast) },
                { label: "Spent to date", value: money(headlines.spend) },
                {
                  label: variance >= 0 ? "Forecast overspend" : "Forecast underspend",
                  value: money(Math.abs(variance)),
                  tone: variance >= 0 ? "var(--viz-negative)" : "var(--viz-positive)",
                },
              ]}
            />
          }
          table={<FinancialTable rows={financials} money={money} />}
          empty={
            financials.length
              ? undefined
              : {
                  title: "No programme budgets",
                  detail: "Budgets appear here once projects are approved into a programme.",
                }
          }
        >
          <BulletChart rows={financials} format={money} labelWidth={180} rowGap={28} />
        </ChartCard>

        <ChartCard
          className="xl:col-span-4"
          title="Delivery health"
          subtitle={`${headlines.rag.total} active projects`}
          info="Overall project health, worst-of across schedule, financial, effort, issues and benefits. Counts are projects, not budget."
          aside={
            <span className="tabular text-xs font-semibold text-muted-foreground">
              {headlines.rag.percentOnTrack}% green
            </span>
          }
          csv={{
            name: "portfolio-health",
            columns: ["Programme", "On track", "At risk", "Off track", "Not set"],
            rows: rollups.map((row) => [
              row.programme.name,
              row.rag.green,
              row.rag.amber,
              row.rag.red,
              row.rag.unset,
            ]),
          }}
        >
          <SegmentedBar segments={ragSegments(headlines.rag)} />
          <div className="mt-5 space-y-3 border-t border-border/60 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              By programme
            </p>
            {rollups.map((rollup) => (
              <div key={rollup.programme.id}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <Link
                    to="/portfolio/programmes/$programmeId"
                    params={{ programmeId: rollup.programme.id }}
                    className="truncate text-xs text-foreground hover:underline"
                  >
                    {rollup.programme.name}
                  </Link>
                  <span className="tabular shrink-0 text-[11px] text-muted-foreground">
                    {rollup.rag.green}/{rollup.rag.total}
                  </span>
                </div>
                <SegmentedBar
                  segments={ragSegments(rollup.rag)}
                  height={8}
                  showInlineLabels={false}
                  className="[&>div:last-of-type]:hidden"
                />
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <MilestoneSlippage className="xl:col-span-7" milestones={allMilestones} />

        <div className="flex flex-col gap-4 xl:col-span-5">
          <ChartCard
            className="flex-1"
            title="Investment by programme"
            subtitle="Approved budget"
            info="Approved delivery budget for active projects, largest first."
            csv={{
              name: "investment-by-programme",
              columns: ["Programme", "Budget", "Projects"],
              rows: rollups.map((row) => [row.programme.name, row.budget, row.rag.total]),
            }}
          >
            <SortedBars
              format={money}
              labelWidth={150}
              rows={[...rollups]
                .sort((a, b) => b.budget - a.budget)
                .map((rollup, index) => ({
                  key: rollup.programme.id,
                  label: rollup.programme.name,
                  value: rollup.budget,
                  colour: `var(--viz-cat-${Math.min(index, 7) + 1})`,
                  tooltip: {
                    title: rollup.programme.name,
                    rows: [
                      { label: "Budget", value: money(rollup.budget) },
                      { label: "Forecast", value: money(rollup.forecast) },
                      { label: "Spend to date", value: money(rollup.actual) },
                      { label: "Active projects", value: String(rollup.rag.total), muted: true },
                    ],
                  },
                }))}
            />
          </ChartCard>
          <ChartCard
            className="flex-1"
            title="Where the risk sits"
            subtitle="Projects amber or red, by programme"
            info="Counts active projects whose overall health is amber or red, so you can see which programme board needs the deep dive."
            csv={{
              name: "risk-by-programme",
              columns: ["Programme", "At risk", "Off track", "Slipped milestones"],
              rows: rollups.map((row) => [
                row.programme.name,
                row.rag.amber,
                row.rag.red,
                row.slipped,
              ]),
            }}
          >
            <SortedBars
              format={(value) => String(value)}
              labelWidth={150}
              rows={[...rollups]
                .sort((a, b) => b.rag.amber + b.rag.red - (a.rag.amber + a.rag.red))
                .map((rollup) => ({
                  key: rollup.programme.id,
                  label: rollup.programme.name,
                  value: rollup.rag.amber + rollup.rag.red,
                  colour: rollup.rag.red
                    ? "var(--viz-critical)"
                    : rollup.rag.amber
                      ? "var(--viz-warning)"
                      : "var(--viz-good)",
                  tooltip: {
                    title: rollup.programme.name,
                    rows: [
                      {
                        label: "Off track",
                        value: String(rollup.rag.red),
                        colour: "var(--viz-critical)",
                      },
                      {
                        label: "At risk",
                        value: String(rollup.rag.amber),
                        colour: "var(--viz-warning)",
                      },
                      {
                        label: "On track",
                        value: String(rollup.rag.green),
                        colour: "var(--viz-good)",
                      },
                      { label: "Slipped milestones", value: String(rollup.slipped), muted: true },
                    ],
                  },
                }))}
            />
          </ChartCard>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <MilestoneDeliveryProfile className="xl:col-span-8" milestones={allMilestones} />
        <HealthByDimension
          className="xl:col-span-4"
          active={active}
          projectHistory={data.projectHistory}
          percentOnTrack={headlines.rag.percentOnTrack}
        />
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">Programmes</h2>
        <BoardWorkspace
          title="Programmes"
          boardKey="programmes"
          manage={false}
          rows={rows}
          columns={columns}
          groupOptions={["group", "status"]}
          titleAdornment={sampleChip}
          renderTitle={(row) => (
            <Link
              to="/portfolio/programmes/$programmeId"
              params={{ programmeId: row.id }}
              className="text-pmo-accent hover:underline"
            >
              {row.title}
            </Link>
          )}
        />
      </section>
    </div>
  );
}

function FinancialTable({
  rows,
  money,
}: {
  rows: FinancialRow[];
  money: (value: number) => string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            {["Programme", "Spend to date", "Forecast", "Budget", "Variance"].map((head) => (
              <th key={head} className="py-2 pr-4 font-medium">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-border/60 last:border-0">
              <td className="py-2 pr-4">{row.label}</td>
              <td className="tabular py-2 pr-4">{money(row.actual)}</td>
              <td className="tabular py-2 pr-4">{money(row.forecast)}</td>
              <td className="tabular py-2 pr-4">{money(row.target)}</td>
              <td
                className="tabular py-2 pr-4"
                style={{
                  color: row.forecast > row.target ? "var(--viz-negative)" : "var(--viz-positive)",
                }}
              >
                {money(row.forecast - row.target)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The dark top band (title, summary strip) and the status bar. Stage 1 of the overview redesign;
 * the progress chart and signals join the band in stages 2 and 3. Closed projects never count.
 */
function OverviewBand({
  data,
  switcher,
  programmeId,
}: {
  data: PortfolioOverview;
  switcher: React.ReactNode;
  programmeId: string | null;
}) {
  const { portfolio, projects, milestones } = data;
  // One RPC call feeds the chart inputs, snapshot history, forecast history, as-of and today.
  const rpc = usePortfolioOverviewData(portfolio);
  const healthComputedAt = useHealthComputedAt();
  const history = rpc.data?.history ?? data.history;
  const projectHistory = rpc.data?.projectHistory ?? data.projectHistory;
  const active = useMemo(() => activeOnly(projects), [projects]);
  const navigate = Route.useNavigate();
  const { open: openParam } = Route.useSearch();
  const format = useFormat();
  const scopedActive = useMemo(
    () => (programmeId ? active.filter((p) => p.programmeId === programmeId) : active),
    [active, programmeId],
  );
  const programmeIds = useMemo(() => (programmeId ? new Set([programmeId]) : null), [programmeId]);
  const assurance = useAssurance();
  const periods = useFinancialPeriods();
  const gaps = useMemo(() => {
    if (!assurance.data) return null;
    const ids = new Set(projects.map((project) => project.id));
    return reportGapCounts(assurance.data.filter((row) => ids.has(row.projectId)));
  }, [assurance.data, projects]);
  const today = rpc.data?.today ?? todayIso();
  const metrics = useMemo(
    () => gaps && getSummaryMetrics({ projects, milestones, history, projectHistory, gaps, today }),
    [projects, milestones, history, projectHistory, gaps, today],
  );
  const months = periodStatus(
    (periods.data ?? []).filter((period) => period.closed).map((period) => period.periodMonth),
    today,
  );
  const settings = useSettings();
  const [range, setRange] = useState<ChartRange>("fy");
  const activeIds = useMemo(
    () => new Set(scopedActive.map((project) => project.id)),
    [scopedActive],
  );
  const scopedInputs = useMemo(() => {
    const raw = rpc.data?.inputs;
    if (!raw) return undefined;
    return {
      ...raw,
      money: raw.money.filter((row) => activeIds.has(row.projectId)),
      tasks: raw.tasks.filter((row) => activeIds.has(row.projectId)),
      risks: raw.risks.filter((row) => row.projectId !== null && activeIds.has(row.projectId)),
    };
  }, [rpc.data, activeIds]);
  const build = (chartRange: ChartRange) =>
    scopedInputs &&
    buildProgressChart({
      inputs: scopedInputs,
      milestones: milestones.filter((milestone) => activeIds.has(milestone.projectId)),
      history: programmeId ? [] : history,
      projectHistory: projectHistory.filter((row) => activeIds.has(row.projectId)),
      liveGreen: scopedActive.length
        ? Math.round(
            (100 * scopedActive.filter((project) => project.health.overall === "On Track").length) /
              scopedActive.length,
          )
        : 0,
      programmeIds,
      today,
      fyStartMonth: settings.regional.financialYearStartMonth,
      range: chartRange,
      redRiskMinScore: rpc.data?.redRiskMinScore ?? 15,
    });
  const progress = useMemo(
    () => build(range),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- build closes over the listed values
    [
      scopedInputs,
      milestones,
      activeIds,
      history,
      projectHistory,
      scopedActive,
      programmeIds,
      today,
      settings.regional.financialYearStartMonth,
      range,
      rpc.data?.redRiskMinScore,
    ],
  );
  const fyProgress = useMemo(
    () => build("fy"),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- signals always use the financial year
    [
      scopedInputs,
      milestones,
      activeIds,
      history,
      projectHistory,
      scopedActive,
      programmeIds,
      today,
      settings.regional.financialYearStartMonth,
      rpc.data?.redRiskMinScore,
    ],
  );
  // The lead series' forecast band, from the database, for the rest of the financial year.
  const fyLastMonth = fyProgress?.points.at(-1)?.month;
  const ranges = useForecastRanges(
    fyLastMonth
      ? {
          projectIds: [...activeIds],
          toMonth: fyLastMonth,
          scope: "fy",
          programmeIds: programmeId ? [programmeId] : null,
        }
      : null,
  );
  const chartData = useMemo(
    () => progress && { ...progress, ranges: chartRanges(ranges.data) },
    [progress, ranges.data],
  );

  const pathway = usePathway();
  const forecasts = rpc.data?.forecasts;
  const [sort, setSort] = useState<WatchSort>("overspend");
  const governance = useGovernance();
  const openChanges = useMemo(() => {
    const counts = new Map<string, number>();
    for (const change of governance.data?.changes ?? [])
      if (change.status === "Proposed")
        counts.set(
          change.scope.projectId ?? "",
          (counts.get(change.scope.projectId ?? "") ?? 0) + 1,
        );
    return counts;
  }, [governance.data]);
  const declared = useMemo(() => {
    const map = new Map<string, { declared: Health; evidenced: Health; divergent: boolean }>();
    for (const row of assurance.data ?? [])
      map.set(row.projectId, {
        declared: row.declared ?? "Not Set",
        evidenced: row.evidenced,
        divergent: row.divergent,
      });
    return map;
  }, [assurance.data]);
  const watch = useMemo(
    () =>
      buildWatchlist({
        active: scopedActive,
        declared,
        forecasts: forecasts ?? [],
        openChanges,
        today,
        sort,
      }),
    [scopedActive, declared, forecasts, openChanges, today, sort],
  );
  const cards = useMemo(
    () => buildProgrammeCards(data.programmes, active, projectHistory, today),
    [data.programmes, active, projectHistory, today],
  );
  const signals = useMemo(() => {
    const monthStart = `${today.slice(0, 7)}-01`;
    const previousPathwayRag = new Map<string, Health>();
    for (const row of rpc.data?.inputs.pathway ?? [])
      if (row.date < monthStart) previousPathwayRag.set(row.item, row.rag);
    const last = fyProgress?.points.at(-1);
    return buildSignals({
      today,
      scopeName: programmeId
        ? (data.programmes.find((p) => p.id === programmeId)?.name ?? "")
        : portfolio.name,
      spendPercent: fyProgress?.current.spend,
      milestonePercent: fyProgress?.current.milestones,
      milestoneYearEndPercent: last?.values.milestones,
      active: scopedActive,
      projectHistory,
      watch: watch.flatMap((group) => group.rows),
      pathway: pathway.data,
      previousPathwayRag,
      programmeIds,
      money: format.compact,
    });
  }, [
    today,
    rpc.data,
    fyProgress,
    programmeId,
    data.programmes,
    portfolio.name,
    scopedActive,
    projectHistory,
    watch,
    pathway.data,
    programmeIds,
    format.compact,
  ]);
  const expanded = useMemo(() => (openParam ?? "").split(",").filter(Boolean), [openParam]);
  const projectsById = useMemo(
    () => new Map(data.projects.map((project) => [project.id, project])),
    [data.projects],
  );
  const toggleRow = (code: string) =>
    navigate({
      search: (prev) => {
        const codes = expanded.includes(code)
          ? expanded.filter((item) => item !== code)
          : [...expanded, code];
        return { ...prev, open: codes.length ? codes.join(",") : undefined };
      },
      replace: true,
      resetScroll: false,
    });
  const selectProgramme = (id: string | null) =>
    navigate({
      search: (prev) => ({ ...prev, programme: id ?? undefined }),
      replace: true,
      resetScroll: false,
    });
  // "Data as of": when the stored health was last refreshed (computed_at).
  const asOf =
    healthComputedAt.data ??
    rpc.data?.asOf ??
    dataAsOf([
      ...projects.flatMap((project) => [project.updatedAt, project.lastReportDate]),
      ...milestones.map((milestone) => milestone.updatedAt),
    ]);
  return (
    <>
      <TopBand>
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-6 lg:px-8">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.05em] text-pmo-muted">Portfolio</p>
            <h1 className="truncate text-xl font-semibold text-pmo-text">{portfolio.name}</h1>
            {portfolio.description && (
              <p className="mt-0.5 truncate text-[13px] text-pmo-muted">{portfolio.description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {switcher}
            <ManagePortfoliosButton />
            <SummarySlideButton
              target={{
                kind: "portfolio",
                id: portfolio.id,
                name: portfolio.name,
                health: portfolio.health,
              }}
              className="border-pmo-line bg-pmo-panel-2 text-pmo-text hover:bg-pmo-line"
            />
            <StateBadge state={portfolio.state} />
            <ArchivedWorkspaceBadge workspaceId={portfolio.workspaceId} />
            <SampleBadge kind="portfolio" id={portfolio.id} />
            <HealthPill health={portfolio.health} />
            <HealthUpdating className="text-pmo-muted" />
          </div>
        </div>
        <div className="mx-auto max-w-[1600px] px-4 pb-1 sm:px-6 lg:px-8">
          <HeroPanel label="Portfolio summary">
            {metrics ? (
              <SummaryStrip metrics={metrics} className="border-t-0 pt-[3px]" />
            ) : (
              <div
                aria-busy
                aria-label="Loading the summary"
                className="h-[78px] animate-pulse border-b border-pmo-line bg-pmo-panel-2/40"
              />
            )}
            {/* items-start: the chart keeps its own height; only the Signals rail stretches. */}
            <div className="flex flex-col min-[1100px]:flex-row min-[1100px]:items-start">
              <div className="min-w-0 flex-1">
                {progress ? (
                  <ProgressChart
                    data={chartData ?? progress}
                    range={range}
                    onRangeChange={setRange}
                  />
                ) : (
                  <ProgressChartSkeleton />
                )}
              </div>
              <div className="border-t border-pmo-line bg-pmo-hero-rail min-[1100px]:w-[380px] min-[1100px]:shrink-0 min-[1100px]:self-stretch min-[1100px]:border-l min-[1100px]:border-t-0">
                <SignalsList signals={signals} />
              </div>
            </div>
          </HeroPanel>
        </div>
      </TopBand>
      <ProgrammeStrip cards={cards} selected={programmeId} onSelect={selectProgramme} />
      <ProjectWatchlist
        groups={watch}
        sort={sort}
        onSortChange={setSort}
        expanded={expanded}
        onToggle={toggleRow}
        projects={projectsById}
      />
      <StatusBarSlot>
        <StatusBar
          asOf={asOf}
          closedMonth={months.closed}
          openMonth={months.open}
          activeProjects={active.length}
        />
      </StatusBarSlot>
    </>
  );
}
