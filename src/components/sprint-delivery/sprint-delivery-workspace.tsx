import { useState } from "react";
import { cn } from "@/lib/utils";
import { QueryState } from "@/components/query-state";
import { useProjectEditPermissions } from "@/hooks/use-org-access";
import { useDelivery, useDeliveryMutations } from "@/hooks/use-sprint-delivery";
import type { ProjectDelivery } from "@/services/sprints";
import { views, type View } from "./shared";
import { Backlog } from "./backlog";
import { Sprints } from "./sprints-view";
import { SprintBoard } from "./sprint-board";
import { DeliverySettingsPanel } from "./delivery-settings-panel";

/** The project's Delivery tab (3.2): backlog, sprint plan and board from Supabase. Reports and
 *  the forecast come back in 3.3, when they read the database's views. */
export function SprintDeliveryWorkspace({ projectId }: { projectId: string }) {
  const query = useDelivery(projectId);
  return <QueryState query={query}>{(d) => <Workspace d={d} />}</QueryState>;
}

function Workspace({ d }: { d: ProjectDelivery }) {
  const canEdit = useProjectEditPermissions(d.projectId).canEdit;
  const actions = useDeliveryMutations(d);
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
        <div className="inline-flex rounded-lg border border-border/70 bg-card p-1 shadow-sm">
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
      {shown === "Backlog" && <Backlog d={d} actions={actions} canEdit={canEdit} />}
      {shown === "Sprints" && <Sprints d={d} actions={actions} canEdit={canEdit} />}
      {shown === "Board" && <SprintBoard d={d} actions={actions} canEdit={canEdit} />}
      <DeliverySettingsPanel d={d} actions={actions} canEdit={canEdit} />
    </div>
  );
}
