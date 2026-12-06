import { useState } from "react";
import { cn } from "@/lib/utils";
import type { DeliveryMutations } from "@/hooks/use-sprint-delivery";
import {
  activeSprint,
  effectiveUnits,
  liveItems,
  statusOf,
  unitLabel,
  type ProjectDelivery,
} from "@/services/sprints";
import { selectCls } from "./shared";

export function SprintBoard({
  d,
  actions,
  canEdit,
}: {
  d: ProjectDelivery;
  actions: DeliveryMutations;
  canEdit: boolean;
}) {
  const sprint = activeSprint(d);
  const [who, setWho] = useState("");
  if (!sprint)
    return (
      <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No active sprint. Start one from the Sprints view.
      </p>
    );
  const items = liveItems(d).filter((i) => i.sprintId === sprint.id);
  const names = Array.from(new Set(items.map((i) => i.assignee).filter(Boolean))) as string[];
  const shown = items.filter((i) => !who || i.assignee === who);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{sprint.name}</h3>
        <span className="text-sm text-muted-foreground">{sprint.goal}</span>
        <div className="ml-auto flex flex-wrap gap-1">
          {["", ...names].map((n) => (
            <button
              key={n || "all"}
              onClick={() => setWho(n)}
              aria-pressed={who === n}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs",
                who === n
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground",
              )}
            >
              {n || "Everyone"}
            </button>
          ))}
        </div>
      </div>
      <div
        className={cn(
          "grid gap-3 overflow-x-auto md:grid-cols-2",
          d.statuses.length > 4 ? "xl:grid-cols-5" : "xl:grid-cols-4",
        )}
      >
        {d.statuses.map((status) => {
          const list = shown.filter((i) => statusOf(d, i).id === status.id);
          return (
            <div
              key={status.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const item = d.items.find((i) => i.id === e.dataTransfer.getData("text/plain"));
                if (canEdit && item && item.statusId !== status.id)
                  actions.updateItem.mutate({ item, patch: { statusId: status.id } });
              }}
              className="min-h-40 rounded-lg border border-border/70 bg-muted/30 p-2"
            >
              <p className="mb-2 flex justify-between px-1 text-xs font-semibold">
                <span>{status.name}</span>
                <span className="text-muted-foreground">
                  {list.reduce((s, i) => s + effectiveUnits(d, i), 0)}
                </span>
              </p>
              <div className="space-y-2">
                {list.map((i) => (
                  <div
                    key={i.id}
                    draggable={canEdit}
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", i.id)}
                    className={cn(
                      "rounded-md border bg-card p-2 text-sm shadow-sm",
                      canEdit && "cursor-grab",
                      status.id === "blocked" ? "border-health-bad/40" : "border-border/70",
                    )}
                  >
                    <p className="leading-5">{i.title}</p>
                    <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                      <span>{i.assignee ?? "Unassigned"}</span>
                      <span>
                        {effectiveUnits(d, i)} {unitLabel(d)}
                      </span>
                    </div>
                    {canEdit && (
                      <select
                        aria-label={`Status of ${i.title}`}
                        className={cn(selectCls, "mt-2 w-full")}
                        value={i.statusId}
                        onChange={(e) =>
                          actions.updateItem.mutate({
                            item: i,
                            patch: { statusId: e.target.value },
                          })
                        }
                      >
                        {d.statuses.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
