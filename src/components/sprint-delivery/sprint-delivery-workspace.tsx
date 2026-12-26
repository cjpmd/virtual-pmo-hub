import { useState } from "react";
import { cn } from "@/lib/utils";
import { QueryState } from "@/components/query-state";
import { useProjectEditPermissions } from "@/hooks/use-org-access";
import { useDelivery, useDeliveryMutations, useSprintHistory } from "@/hooks/use-sprint-delivery";
import type { ProjectDelivery } from "@/services/sprints";
import { views, type View } from "./shared";
import { Backlog } from "./backlog";
import { Sprints } from "./sprints-view";
import { SprintBoard } from "./sprint-board";
import { DeliverySettingsPanel } from "./delivery-settings-panel";
import { Reports } from "./reports-view";
import { ForecastView } from "./forecast-view";

/** The project's Delivery tab: backlog, sprint plan and board (3.2), and the reports and
 *  forecast, which the database works out (3.3). */
export function SprintDeliveryWorkspace({
  projectId,
  projectCode,
}: {
  projectId: string;
  projectCode: string;
}) {
  const query = useDelivery(projectId);
  return (
    <QueryState query={query}>{(d) => <Workspace d={d} projectCode={projectCode} />}</QueryState>
  );
}

function Workspace({ d, projectCode }: { d: ProjectDelivery; projectCode: string }) {
  const canEdit = useProjectEditPermissions(d.projectId).canEdit;
  const actions = useDeliveryMutations(d);
  // The latest closed sprint's rolling 3-sprint average, from the database (v_sprint_velocity).
  const velocity = useSprintHistory(d.projectId).data?.velocity.at(-1)?.average ?? 0;
  const agile = d.settings.approach !== "waterfall";
  const [view, setView] = useState<View>("Backlog");
  const available = views.filter((v) => agile || (v !== "Sprints" && v !== "Board"));
  const shown = available.includes(view) ? view : "Backlog";
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold">Delivery</h2>
          <p className="mt-1 text-sm text-muted-foreground capitalize">
            {d.settings.approach} delivery · work measured in{" "}
            {d.settings.workUnit.replace("_", " ")} · {d.settings.sprintLengthDays}-day{" "}
            {agile ? "sprints" : "periods"}
          </p>
        </div>
        <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-border/70 bg-card p-1 shadow-sm">
          {available.map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={shown === v}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm",
                shown === v
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {!d.sprints.length && agile && (
        <p className="rounded-lg border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
          No sprints yet. Add work to the backlog, then plan the first sprint in the Sprints view.
        </p>
      )}
      {shown === "Backlog" && (
        <Backlog d={d} actions={actions} canEdit={canEdit} velocity={velocity} />
      )}
      {shown === "Sprints" && (
        <Sprints d={d} actions={actions} canEdit={canEdit} velocity={velocity} />
      )}
      {shown === "Board" && <SprintBoard d={d} actions={actions} canEdit={canEdit} />}
      {shown === "Reports" && (
        <Reports
          projectCode={projectCode}
          d={d}
          canEdit={canEdit}
          onSavePlanVelocity={(planVelocity) => actions.saveSettings.mutate({ planVelocity })}
        />
      )}
      {shown === "Forecast" && <ForecastView d={d} />}
      <DeliverySettingsPanel d={d} actions={actions} canEdit={canEdit} />
    </div>
  );
}
