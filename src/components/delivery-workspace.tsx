import { lazy, Suspense } from "react";
import { PageSkeleton } from "@/components/query-state";

/**
 * The project's Delivery tab and forecast card (shown when VITE_SPRINT_DELIVERY is on). The
 * backlog, sprint plan and board read and write Supabase (3.2); the reports and the
 * evidence-based forecast are worked out in the database (3.3). Both load on demand.
 */
const SprintDeliveryWorkspace = lazy(() =>
  import("./sprint-delivery/sprint-delivery-workspace").then((module) => ({
    default: module.SprintDeliveryWorkspace,
  })),
);
const LazyForecastPanel = lazy(() =>
  import("./sprint-delivery/forecast-view").then((module) => ({
    default: module.SprintForecastPanel,
  })),
);

/** projectId is the project's id (uuid); projectCode names CSV exports. */
export function DeliveryWorkspace({
  projectId,
  projectCode,
}: {
  projectId: string;
  projectCode: string;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SprintDeliveryWorkspace projectId={projectId} projectCode={projectCode} />
    </Suspense>
  );
}

/** The evidence-based forecast card, for the project overview (loads on demand). */
export function ForecastPanel({ projectId, compact }: { projectId: string; compact?: boolean }) {
  return (
    <Suspense fallback={<div className="h-32 animate-pulse rounded-lg border bg-card" />}>
      <LazyForecastPanel projectId={projectId} {...(compact !== undefined && { compact })} />
    </Suspense>
  );
}
