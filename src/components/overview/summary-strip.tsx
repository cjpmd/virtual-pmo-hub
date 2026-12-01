import { useFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  changeTone,
  forecastVsBudget,
  type MetricKey,
  type MetricUnit,
  type SummaryMetric,
  spendShare,
  type Tone,
  valueTone,
} from "@/services/overview";

const toneClass: Record<Tone, string> = {
  good: "text-pmo-good",
  bad: "text-pmo-bad-text",
  neutral: "text-pmo-muted",
};

const valueClass = {
  bad: "text-pmo-bad-text",
  warn: "text-pmo-warn-text",
  neutral: "text-pmo-text",
} as const;

/**
 * The overview's headline figures: label, value and change since last month per cell. Change
 * colour follows the metric's good/bad direction (METRIC_SENSE), never up or down, and is always
 * paired with an arrow and words. Uses the pmo tokens, so it follows whichever theme wraps it
 * (the hero panel on the overview). The lead metric (forecast, shown as "Forecast vs budget")
 * gets a wider cell, a larger figure and "of £X approved · £Y over / under" beneath; a figure is
 * coloured only when it carries a verdict (valueTone). Spent to date has a % of budget bar.
 */
export function SummaryStrip({
  metrics,
  scope = "portfolio",
  lead = "forecast",
  className,
}: {
  metrics: SummaryMetric[];
  /** The headline metric: wider cell, larger figure. */
  lead?: MetricKey;
  /** project: "No previous month" until the first month-end exists. */
  scope?: "portfolio" | "project";
  className?: string;
}) {
  const format = useFormat();
  const show = (value: number, unit: MetricUnit, signed = false) => {
    const sign = signed && value > 0 ? "+" : signed && value < 0 ? "−" : "";
    const abs = signed ? Math.abs(value) : value;
    if (unit === "money") return `${sign}${format.compact(abs)}`;
    if (unit === "percent") return `${sign}${abs.toFixed(1)}%`;
    return `${sign}${format.number(abs, 0)}`;
  };
  const vsBudget = forecastVsBudget(metrics);
  const spent = spendShare(metrics);
  return (
    <section
      aria-label="Summary"
      className={cn("flex flex-wrap border-y border-pmo-line font-geist", className)}
    >
      {metrics
        // The approved budget is in the lead cell's "of £X approved" line, so it has no cell.
        .filter((metric) => !(metric.key === "budget" && lead === "forecast" && vsBudget))
        .map((metric) => {
          const tone = changeTone(metric.key, metric.change);
          const changeUnit = metric.changeUnit ?? (metric.unit === "ratio" ? "count" : metric.unit);
          const value =
            metric.unit === "date"
              ? metric.date
                ? format.date(metric.date)
                : "—"
              : metric.unit === "ratio"
                ? `${metric.value} / ${metric.of ?? 0}`
                : metric.key === "variance"
                  ? show(metric.value, "percent", true)
                  : show(metric.value, metric.unit);
          // Month on month: shown only when something changed; nothing when it's flat.
          const change =
            metric.change === null || metric.change === 0
              ? null
              : `${metric.change > 0 ? "▲" : "▼"} ${show(Math.abs(metric.change), changeUnit)} m/m`;
          // Variance's money ("£750k over") repeats the lead cell's line, so it isn't shown here.
          const detail = metric.key === "variance" ? undefined : metric.detail;
          const isLead = metric.key === lead;
          return (
            <div
              key={metric.key}
              className={cn(
                "flex min-w-0 flex-col gap-0.5 border-r border-pmo-line px-[18px] py-3 last:border-r-0",
                isLead ? "flex-[1.6_1_220px]" : "flex-[1_1_150px]",
              )}
            >
              <span className="text-[11px] uppercase tracking-[0.05em] text-pmo-muted">
                {isLead && metric.key === "forecast" ? "Forecast vs budget" : metric.label}
              </span>
              <span
                className={cn(
                  "pmo-num font-medium",
                  isLead ? "text-[28px] leading-tight" : "text-xl",
                  valueClass[valueTone(metric)],
                )}
              >
                {value}
              </span>
              {isLead && metric.key === "forecast" && vsBudget && (
                <span className="pmo-num text-[12px] text-pmo-muted">
                  of {format.compact(vsBudget.budget)} approved ·{" "}
                  {vsBudget.direction === "on" ? (
                    "on budget"
                  ) : (
                    <span
                      className={
                        vsBudget.direction === "over"
                          ? "text-pmo-bad-text"
                          : "text-health-good-foreground"
                      }
                    >
                      {format.compact(vsBudget.difference)} {vsBudget.direction}
                    </span>
                  )}
                </span>
              )}
              {metric.key === "spend" && spent !== null && (
                <span
                  aria-hidden
                  className="my-1 block h-1 w-full max-w-[160px] overflow-hidden rounded-full bg-pmo-track"
                >
                  <span
                    className="block h-full rounded-full bg-pmo-accent"
                    style={{ width: `${spent}%` }}
                  />
                </span>
              )}
              {change !== null ? (
                <span className={cn("pmo-num text-[11px]", toneClass[tone])}>{change}</span>
              ) : metric.change === null && !detail ? (
                <span className="pmo-num text-[11px] text-pmo-muted">
                  {scope === "project" ? "No previous month" : "no history yet"}
                </span>
              ) : null}
              {detail && (
                <span className={cn("pmo-num text-[11px]", toneClass[detail.tone])}>
                  {detail.text}
                </span>
              )}
            </div>
          );
        })}
    </section>
  );
}
