import { useMemo } from "react";
import { StatusBarSlot, TopBand } from "@/components/shell-slots";
import { ProgressChart, ProgressChartSkeleton } from "@/components/overview/progress-chart";
import { HeroPanel } from "@/components/overview/hero-panel";
import { useForecastRanges } from "@/hooks/use-forecast-ranges";
import { chartRanges } from "@/services/forecast-ranges";
import { SignalsList } from "@/components/overview/signals-list";
import { StatusBar } from "@/components/overview/status-bar";
import { SummaryStrip } from "@/components/overview/summary-strip";
import { useProjectOverview } from "@/hooks/use-project-overview";
import { useFormat } from "@/lib/format";
import { dataAsOf, getProjectSummaryMetrics } from "@/services/overview";
import type { ProjectGate } from "@/services/gate-ticks";
import { buildProjectSignals } from "@/services/overview-panels";
import { addMonths, buildProgressChart } from "@/services/progress-chart";
import type { ProjectSummary } from "@/services/hierarchy";
import { useSettings } from "@/services/settings";

const monthName = (month: string) =>
  new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1, 1)).toLocaleString("en-GB", {
    month: "long",
    timeZone: "UTC",
  });

/**
 * The project overview's second band (project overview design, Stage 3): summary strip,
 * progress chart and assurance signals, plus the status bar. One RPC (get_project_overview)
 * feeds the shared builders and components with scope = "project".
 */
export function ProjectOverviewBand({
  project,
  gate,
  gatesNotPassed,
}: {
  project: Pick<ProjectSummary, "id">;
  /**
   * The current phase's gate milestone (v_project_gates) with its checklist (Plan › Gates), for
   * the gate signal.
   */
  gate?:
    { title: string; date: string; delivered: boolean; passed: number; total: number } | undefined;
  /** Earlier phases' gate milestones not yet passed (v_project_gates), for data quality. */
  gatesNotPassed?: ProjectGate[] | undefined;
}) {
  const query = useProjectOverview(project.id);
  const settings = useSettings();
  const format = useFormat();
  const data = query.data;

  const built = useMemo(() => {
    if (!data) return null;
    const { today, health, financials } = data;
    const closed = data.project.state === "closed";
    const budget = financials?.budget ?? 0;
    const metrics = getProjectSummaryMetrics({
      financials,
      forecastHistory: data.forecastHistory,
      milestones: data.milestones,
      risks: data.inputs.risks,
      redRiskMinScore: data.redRiskMinScore,
      forecastFinish: health?.forecastFinishDate ?? null,
      finishVsBaselineDays: health?.finishVsBaselineDays ?? null,
      today,
    });
    const progress = buildProgressChart({
      inputs: data.inputs,
      milestones: data.milestones,
      history: [],
      projectHistory: data.projectHistory,
      liveGreen: 0,
      programmeIds: null,
      today,
      fyStartMonth: settings.regional.financialYearStartMonth,
      range: "all",
      redRiskMinScore: data.redRiskMinScore,
      project: {
        startDate: data.project.startDate,
        baselineFinishDate: data.project.baselineFinishDate,
        forecastFinishDate: health?.forecastFinishDate ?? null,
        budget,
        actualsThrough: (financials?.actualsThrough ?? data.cutoffMonth)?.slice(0, 7) ?? null,
        closed,
      },
    });
    // Spend and plan at the last closed month, read from the chart so both show one number.
    const closedPoint = progress.points.find(
      (point) => point.month === (financials?.actualsThrough ?? data.cutoffMonth)?.slice(0, 7),
    );
    const signals = buildProjectSignals({
      code: data.project.code,
      today,
      closed,
      health,
      openRaid: data.openRaid,
      redRiskMinScore: data.redRiskMinScore,
      spendVsPlan:
        closedPoint?.values.spend !== undefined && closedPoint.values.plan !== undefined
          ? {
              month: monthName(closedPoint.month),
              spend: closedPoint.values.spend,
              plan: closedPoint.values.plan,
            }
          : undefined,
      milestonesBaselinedByNow: data.milestones.filter((m) => m.baselineDate <= today).length,
      milestonesDelivered: data.milestones.filter((m) => m.actualDate).length,
      nextGate:
        gate && !gate.delivered
          ? { title: gate.title, date: gate.date, passed: gate.passed, total: gate.total }
          : undefined,
      gatesNotPassed: (gatesNotPassed ?? []).map((item) => ({
        ref: item.ref,
        title: item.title,
        gatePhase: item.gatePhase,
        projectPhase: item.projectPhase,
      })),
      date: (iso) => format.date(iso),
    });
    const closedMonth = data.cutoffMonth?.slice(0, 7) ?? null;
    const asOf = dataAsOf([
      data.project.updatedAt,
      data.latestReport?.submittedAt,
      ...data.milestones.map((m) => m.updatedAt),
      ...data.openRaid.map((item) => item.updatedAt),
    ]);
    return {
      closed,
      metrics,
      progress,
      signals,
      asOf,
      closedMonth: closedMonth ? monthName(closedMonth) : null,
      openMonth: monthName(closedMonth ? addMonths(closedMonth, 1) : today.slice(0, 7)),
    };
  }, [data, settings.regional.financialYearStartMonth, format, gate, gatesNotPassed]);

  // The lead series' forecast band, from the database, over the project's whole window.
  const lastMonth = built?.progress.points.at(-1)?.month;
  const ranges = useForecastRanges(
    lastMonth && !built?.closed
      ? { projectIds: [project.id], toMonth: lastMonth, scope: "life" }
      : null,
  );
  const progress = useMemo(
    () => built && { ...built.progress, ranges: chartRanges(ranges.data) },
    [built, ranges.data],
  );

  if (query.isSuccess && !data) return null;
  return (
    <>
      <TopBand>
        <div className="mx-auto max-w-[1600px] px-4 pb-1 pt-5 sm:px-6 lg:px-8">
          <HeroPanel label="Project summary">
            {built ? (
              <SummaryStrip
                scope="project"
                metrics={built.metrics}
                className="border-t-0 pt-[3px]"
              />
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
                {built ? (
                  <ProgressChart scope="project" data={progress ?? built.progress} />
                ) : (
                  <ProgressChartSkeleton scope="project" />
                )}
              </div>
              <div className="border-t border-pmo-line bg-pmo-hero-rail min-[1100px]:w-[340px] min-[1100px]:shrink-0 min-[1100px]:self-stretch min-[1100px]:border-l min-[1100px]:border-t-0">
                {built ? (
                  <SignalsList scope="project" signals={built.signals} />
                ) : (
                  <div
                    aria-busy
                    aria-label="Loading the signals"
                    className="m-4 h-[220px] animate-pulse rounded-md bg-pmo-panel-2/40"
                  />
                )}
              </div>
            </div>
          </HeroPanel>
        </div>
      </TopBand>
      {built && (
        <StatusBarSlot>
          <StatusBar
            scope="project"
            asOf={built.asOf}
            closedMonth={built.closedMonth}
            openMonth={built.openMonth}
          />
        </StatusBarSlot>
      )}
    </>
  );
}
