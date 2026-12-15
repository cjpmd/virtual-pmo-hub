import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ChartCard, LegendItem, TimeRange } from "@/components/charts/chart-card";
import { AxisStrip, Dumbbell, StatStrip, type DumbbellDatum } from "@/components/charts/primitives";
import { useFormat } from "@/lib/format";
import { todayIso } from "@/lib/today";
import {
  dayNumber,
  getMilestoneMetrics,
  scoreTextColour,
  slipColour,
  slipSeverity,
  slipTextColour,
  type PortfolioMilestone,
} from "@/services/analytics";
import {
  comingUp,
  defaultMilestoneView,
  isMissed,
  recent,
  RECENT_DAYS,
  slipped,
  type MilestoneHorizon,
  type MilestoneView,
} from "@/services/milestone-views";
import { milestoneState } from "@/services/milestone-status";
import type { ProjectOverviewMilestone } from "@/services/project-overview";
import { scheduleStats, slipRows, type SlipBand } from "@/services/project-schedule";

const horizons = [
  { value: "90", label: "90d" },
  { value: "180", label: "6m" },
  { value: "all", label: "All" },
];

type Props =
  | { scope?: "portfolio"; milestones: PortfolioMilestone[]; className?: string | undefined }
  | {
      scope: "project";
      milestones: ProjectOverviewMilestone[];
      today: string;
      /** Closed projects show final values: no today marker. */
      closed?: boolean | undefined;
      /** Opens the milestones list to add one (empty state). */
      onAddMilestone?: (() => void) | undefined;
      /** Compact (portfolio row panel): last two delivered, next N open plus any slipped. */
      size?: "default" | "compact" | undefined;
      /** How many upcoming milestones to show in compact mode (default 5). */
      compactLimit?: number | undefined;
      className?: string | undefined;
    };

/**
 * Milestones as dumbbells (portfolio spec §4). Portfolio: coming up, recent or slipped. Project:
 * every milestone, by date or by slip, with today marked through every row.
 */
export function MilestoneSlippage(props: Props) {
  return props.scope === "project" ? (
    <ProjectSlippage {...props} />
  ) : (
    <PortfolioSlippage milestones={props.milestones} className={props.className} />
  );
}

const BAND_COLOUR: Record<SlipBand, string> = {
  on_time: "var(--viz-good)",
  minor: "var(--viz-warning)",
  material: "var(--viz-serious)",
  severe: "var(--viz-critical)",
};
/** Text-safe versions of the band colours (4.5:1 on the card) for the value labels. */
const BAND_TEXT: Record<SlipBand, string> = {
  on_time: "var(--health-good-foreground)",
  minor: "var(--health-warn-foreground)",
  material: "var(--health-warn-foreground)",
  severe: "var(--health-bad-foreground)",
};
const scoreText = (percent: number) =>
  percent >= 80
    ? "var(--health-good-foreground)"
    : percent >= 60
      ? "var(--health-warn-foreground)"
      : "var(--health-bad-foreground)";
/** Value column wide enough for "Overdue 99d", so every row's track lines up with the axis. */
const VALUE_WIDTH = 76;
const sorts = [
  { value: "date", label: "By date" },
  { value: "slip", label: "By slip" },
];

function ProjectSlippage({
  milestones,
  today,
  closed,
  onAddMilestone,
  size,
  compactLimit = 5,
  className,
}: Extract<Props, { scope: "project" }>) {
  const format = useFormat();
  const compact = size === "compact";
  const [sort, setSort] = useState<"date" | "slip">("date");
  const stats = useMemo(() => scheduleStats(milestones, today), [milestones, today]);
  const rows = useMemo(() => {
    const all = slipRows(milestones, today, sort);
    if (!compact) return all;
    // The last two delivered, then the next N open milestones by baseline date, plus any other
    // open one that has slipped.
    const delivered = all
      .filter((row) => row.delivered)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 2)
      .reverse();
    const open = all.filter((row) => !row.delivered);
    const next = new Set(open.slice(0, compactLimit).map((row) => row.id));
    return [...delivered, ...open.filter((row) => next.has(row.id) || row.slip > 0 || row.overdue)];
  }, [milestones, today, sort, compact, compactLimit]);
  const data: DumbbellDatum[] = rows.map((row) => ({
    key: row.id,
    label: row.title,
    sublabel: row.subtitle,
    from: dayNumber(row.baselineDate),
    to: dayNumber(row.date),
    colour: row.overdue ? "var(--viz-critical)" : BAND_COLOUR[row.band],
    textColour: row.overdue ? "var(--health-bad-foreground)" : BAND_TEXT[row.band],
    fromLabel: format.date(row.baselineDate),
    toLabel: format.date(row.date),
    valueLabel: row.valueLabel,
    dashed: !row.delivered,
    toKind: row.delivered ? "Delivered" : "Forecast",
    note: row.subtitle,
  }));
  const todayDay = dayNumber(today);
  const days = [...data.flatMap((row) => [row.from, row.to]), ...(closed ? [] : [todayDay])];
  const span = data.length ? [Math.min(...days), Math.max(...days)] : [];
  return (
    <ChartCard
      className={className}
      title="Milestone slippage"
      subtitle={
        compact
          ? `Last delivered, next ${compactLimit} open and any that have slipped`
          : "Every milestone on this project, baseline against actual or forecast"
      }
      info="The hollow dot is the baselined date and the filled dot is the actual date for delivered milestones, or the current forecast for the rest. Solid connectors are delivered, dashed are not yet delivered; the colour is the slip band. Overdue milestones are past their forecast date and not yet delivered. The dashed vertical line is today."
      {...(compact
        ? {}
        : {
            timeRange: {
              value: sort,
              options: sorts,
              onChange: (v: string) => setSort(v as "date" | "slip"),
            },
          })}
      legend={
        <>
          <LegendItem colour="var(--viz-ink-muted)" label="Baseline" shape="dot" />
          <LegendItem colour="var(--viz-good)" label="On time" shape="dot" />
          <LegendItem colour="var(--viz-warning)" label="Up to 14 days" shape="dot" />
          <LegendItem colour="var(--viz-serious)" label="15–30 days" shape="dot" />
          <LegendItem colour="var(--viz-critical)" label="Over 30 days or overdue" shape="dot" />
          <LegendItem colour="var(--viz-ink-muted)" label="Not yet delivered" shape="dashed" />
        </>
      }
      csv={{
        name: "project-milestone-slippage",
        columns: [
          "Milestone",
          "Status",
          "Baseline",
          "Actual or forecast",
          "Slip days",
          "Days overdue",
        ],
        rows: rows.map((row) => [
          row.title,
          row.subtitle,
          format.date(row.baselineDate),
          format.date(row.date),
          row.slip,
          row.overdueDays,
        ]),
      }}
      footer={
        compact ? undefined : (
          <StatStrip
            items={[
              { label: "Due next 30 days", value: String(stats.dueNext30) },
              {
                label: "Overdue",
                value: String(stats.overdue),
                tone: stats.overdue ? "var(--health-bad-foreground)" : undefined,
              },
              {
                label: "Reforecast",
                value: String(stats.reforecast),
                tone: stats.reforecast ? "var(--health-warn-foreground)" : undefined,
              },
              {
                label: "Hit baseline",
                value: stats.hitBaseline === null ? "—" : `${stats.hitBaseline}%`,
                tone: stats.hitBaseline === null ? undefined : scoreText(stats.hitBaseline),
              },
            ]}
          />
        )
      }
      empty={
        data.length
          ? undefined
          : compact && milestones.length
            ? { title: "No open milestones", detail: "Every milestone has been delivered." }
            : {
                title: "No milestones yet",
                detail: "Add milestones with baseline dates to track slippage here.",
                action: onAddMilestone ? (
                  <Button size="sm" onClick={onAddMilestone}>
                    Add milestone
                  </Button>
                ) : undefined,
              }
      }
    >
      <Dumbbell
        rows={data}
        valueWidth={VALUE_WIDTH}
        {...(compact ? { labelWidth: 140 } : {})}
        {...(span.length === 2 ? { min: span[0], max: span[1] } : {})}
        marker={closed ? undefined : { value: todayDay, label: `Today, ${format.date(today)}` }}
      />
      {span.length === 2 ? (
        <AxisStrip
          labelWidth={compact ? 140 : 190}
          trailingWidth={VALUE_WIDTH}
          ticks={span.map((day) => format.shortDate(new Date((day as number) * 86400000)))}
        />
      ) : null}
    </ChartCard>
  );
}

const views: Array<{ value: MilestoneView; label: string }> = [
  { value: "coming", label: "Coming up" },
  { value: "recent", label: "Recent" },
  { value: "slipped", label: "Slipped" },
];
const VIEW_SUBTITLE: Record<MilestoneView, string> = {
  coming: "Next milestones due across the portfolio",
  recent: `Delivered in the last ${RECENT_DAYS} days, and any past their forecast`,
  slipped: "Largest reforecasts against baseline",
};
const VIEW_EMPTY: Record<MilestoneView, { title: string; detail: string }> = {
  coming: {
    title: "Nothing coming up",
    detail: "No open milestone is forecast in this window.",
  },
  recent: {
    title: "Nothing recent",
    detail: `No milestone was delivered in the last ${RECENT_DAYS} days, and none is past its forecast.`,
  },
  slipped: {
    title: "Nothing has slipped",
    detail: "No incomplete milestone in this window is forecast later than its baseline.",
  },
};
const horizonDays = (value: string): MilestoneHorizon => (value === "all" ? null : Number(value));

function PortfolioSlippage({
  milestones: allMilestones,
  className,
}: {
  milestones: PortfolioMilestone[];
  className?: string | undefined;
}) {
  const format = useFormat();
  const today = todayIso();
  const [horizon, setHorizon] = useState("180");
  // Null until the person picks a view: then it opens on Slipped, or Coming up when nothing has.
  const [chosen, setChosen] = useState<MilestoneView | null>(null);
  const milestoneMetrics = getMilestoneMetrics(allMilestones);
  const view = chosen ?? defaultMilestoneView(allMilestones, today, horizonDays(horizon));
  const items = useMemo(
    () =>
      view === "coming"
        ? comingUp(allMilestones, today, horizonDays(horizon))
        : view === "recent"
          ? recent(allMilestones, today)
          : slipped(allMilestones, today, horizonDays(horizon)),
    [allMilestones, today, horizon, view],
  );
  const status = (item: PortfolioMilestone) =>
    item.actualDate
      ? `Delivered ${format.date(item.actualDate)}`
      : isMissed(item, today)
        ? `Overdue, forecast ${format.date(item.forecastDate)}`
        : item.slipDays > 0
          ? `Reforecast to ${format.date(item.forecastDate)}`
          : `Due ${format.date(item.forecastDate)}`;
  const rows: DumbbellDatum[] = items.map((item) => {
    const state = milestoneState(item, today);
    const missed = state.kind === "overdue";
    const severity = slipSeverity(item.slipDays);
    const date = item.actualDate ?? item.forecastDate;
    return {
      key: item.id,
      label: item.title,
      sublabel: `${item.projectName} · ${item.ownerName}`,
      from: dayNumber(item.baselineDate),
      to: dayNumber(date),
      colour: missed ? "var(--viz-critical)" : slipColour[severity],
      textColour: missed ? "var(--health-bad-foreground)" : slipTextColour[severity],
      fromLabel: format.date(item.baselineDate),
      toLabel: format.date(date),
      valueLabel: state.label,
      dashed: !item.actualDate,
      toKind: item.actualDate ? "Delivered" : "Forecast",
      note: status(item),
    };
  });
  const todayDay = dayNumber(today);
  const marked = view !== "slipped";
  const days = [...rows.flatMap((row) => [row.from, row.to]), ...(marked ? [todayDay] : [])];
  const span = rows.length ? [Math.min(...days), Math.max(...days)] : [];
  return (
    <ChartCard
      className={className}
      title="Milestones"
      subtitle={VIEW_SUBTITLE[view]}
      info="The hollow dot is the baselined date and the filled dot is the actual date for delivered milestones, or the current forecast for the rest. Solid connectors are delivered, dashed are not yet delivered; the colour is the slip. Overdue milestones are past their forecast date and not yet delivered. The dashed vertical line is today."
      timeRange={{
        value: view,
        options: views,
        onChange: (value) => setChosen(value as MilestoneView),
        label: "Milestones to show",
      }}
      controls={
        view === "recent" ? undefined : (
          <>
            <span className="text-[11px] text-muted-foreground">Forecast within</span>
            <TimeRange
              value={horizon}
              options={horizons}
              onChange={setHorizon}
              label="Forecast within"
            />
          </>
        )
      }
      aside={
        <Link
          to="/delivery/milestones"
          className="text-xs font-semibold text-pmo-accent hover:underline"
        >
          View all
        </Link>
      }
      legend={
        <>
          <LegendItem colour="var(--viz-ink-muted)" label="Baseline" shape="dot" />
          <LegendItem colour="var(--viz-good)" label="On time" shape="dot" />
          <LegendItem colour="var(--viz-warning)" label="Up to 14 days" shape="dot" />
          <LegendItem colour="var(--viz-serious)" label="15–30 days" shape="dot" />
          <LegendItem colour="var(--viz-critical)" label="Over 30 days or overdue" shape="dot" />
          <LegendItem colour="var(--viz-ink-muted)" label="Not yet delivered" shape="dashed" />
        </>
      }
      csv={{
        name: `milestones-${view}`,
        columns: [
          "Milestone",
          "Project",
          "Owner",
          "Status",
          "Baseline",
          "Actual or forecast",
          "Slip days",
        ],
        rows: items.map((item) => [
          item.title,
          item.projectName,
          item.ownerName,
          status(item),
          format.date(item.baselineDate),
          format.date(item.actualDate ?? item.forecastDate),
          item.slipDays,
        ]),
      }}
      footer={
        <StatStrip
          items={[
            { label: "Due next 30 days", value: String(milestoneMetrics.upcoming) },
            {
              label: "Overdue",
              value: String(milestoneMetrics.overdue),
              tone: milestoneMetrics.overdue ? "var(--health-bad-foreground)" : undefined,
            },
            {
              label: "Reforecast",
              value: String(milestoneMetrics.slipped),
              tone: "var(--health-warn-foreground)",
            },
            {
              label: "Hit baseline (90d)",
              value: `${milestoneMetrics.percentOnTime}%`,
              tone: scoreTextColour(milestoneMetrics.percentOnTime),
            },
          ]}
        />
      }
      empty={rows.length ? undefined : VIEW_EMPTY[view]}
    >
      <Dumbbell
        rows={rows}
        valueWidth={VALUE_WIDTH}
        {...(span.length === 2 ? { min: span[0], max: span[1] } : {})}
        marker={marked ? { value: todayDay, label: `Today, ${format.date(today)}` } : undefined}
      />
      {span.length === 2 ? (
        <AxisStrip
          labelWidth={190}
          trailingWidth={VALUE_WIDTH}
          ticks={span.map((day) => format.shortDate(new Date((day as number) * 86400000)))}
        />
      ) : null}
    </ChartCard>
  );
}
