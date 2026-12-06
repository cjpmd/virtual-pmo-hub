import { lazy, Suspense } from "react";
import { PageSkeleton } from "@/components/query-state";

/**
 * The project's Delivery tab (shown when VITE_SPRINT_DELIVERY is on). Since 3.2 the backlog,
 * sprint plan and board read and write Supabase (./sprint-delivery). The evidence-based
 * forecast still says "no sprint data" until 3.3 moves the forecast into the database.
 */
const SprintDeliveryWorkspace = lazy(() =>
  import("./sprint-delivery/sprint-delivery-workspace").then((module) => ({
    default: module.SprintDeliveryWorkspace,
  })),
);

function NoSprintData({ title }: { title: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-5 text-sm">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-muted-foreground">
        No sprint forecast yet. The burn-up, velocity and the what-if forecast return once the
        forecast is worked out in ORMO PMO&apos;s database.
      </p>
    </div>
  );
}

/** projectId is the project's id (uuid). */
export function DeliveryWorkspace({ projectId }: { projectId: string }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SprintDeliveryWorkspace projectId={projectId} />
    </Suspense>
  );
}

export function ForecastPanel(_props: { projectId: string; compact?: boolean }) {
  return <NoSprintData title="Evidence-based forecast" />;
}
