import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { DeliveryMutations } from "@/hooks/use-sprint-delivery";
import {
  TODAY,
  periodEndDate,
  toDate,
  type DeliverySettings,
  type ProjectDelivery,
} from "@/services/sprints";
import { CommitInput } from "./commit-input";
import { fmt, selectCls } from "./shared";

/** Whole numbers from a CommitInput, at least `min`; anything else is ignored (undefined). */
const whole = (text: string, min: number) => {
  const n = Number(text);
  return text.trim() !== "" && Number.isInteger(n) && n >= min ? n : undefined;
};

export function DeliverySettingsPanel({
  d,
  actions,
  canEdit,
}: {
  d: ProjectDelivery;
  actions: DeliveryMutations;
  canEdit: boolean;
}) {
  const [open, setOpen] = useState(false);
  const s = d.settings;
  const save = (patch: Partial<DeliverySettings>) => actions.saveSettings.mutate(patch);
  const upcoming = d.closures.filter((c) => c.end >= TODAY).slice(0, 8);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      className="rounded-lg border border-border/70 bg-card p-4 shadow-sm"
    >
      <summary className="cursor-pointer text-sm font-semibold">
        Delivery settings and closure days
      </summary>
      {!d.settingsSaved && (
        <p className="mt-3 text-xs text-muted-foreground">
          Showing the defaults. {canEdit ? "Changing any setting saves them for this project." : ""}
        </p>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Label className="text-xs">
          Delivery approach
          <select
            className={cn(selectCls, "mt-1 w-full")}
            value={s.approach}
            disabled={!canEdit}
            onChange={(e) => save({ approach: e.target.value as DeliverySettings["approach"] })}
          >
            <option value="agile">Agile</option>
            <option value="hybrid">Hybrid</option>
            <option value="waterfall">Waterfall</option>
          </select>
        </Label>
        <Label className="text-xs">
          Work unit
          <select
            className={cn(selectCls, "mt-1 w-full")}
            value={s.workUnit}
            disabled={!canEdit}
            onChange={(e) => save({ workUnit: e.target.value as DeliverySettings["workUnit"] })}
          >
            <option value="points">Story points</option>
            <option value="tasks">Task count</option>
            <option value="effort_hours">Effort hours</option>
          </select>
        </Label>
        <Label className="text-xs">
          Sprint length (days)
          <CommitInput
            type="number"
            min={1}
            max={90}
            className="mt-1"
            disabled={!canEdit}
            value={String(s.sprintLengthDays)}
            onCommit={(text) => {
              const days = whole(text, 1);
              if (days !== undefined && days <= 90) save({ sprintLengthDays: days });
            }}
          />
        </Label>
        <Label className="text-xs">
          RAG tolerance (days)
          <CommitInput
            type="number"
            min={0}
            className="mt-1"
            disabled={!canEdit}
            value={String(s.ragToleranceDays)}
            onCommit={(text) => {
              const days = whole(text, 0);
              if (days !== undefined && days <= 365) save({ ragToleranceDays: days });
            }}
          />
        </Label>
        <Label className="text-xs">
          Baseline scope
          <CommitInput
            type="number"
            min={0}
            step="any"
            className="mt-1"
            disabled={!canEdit}
            value={String(s.baselineScope)}
            onCommit={(text) => {
              const scope = Number(text);
              if (text.trim() !== "" && Number.isFinite(scope) && scope >= 0)
                save({ baselineScope: scope });
            }}
          />
        </Label>
        <Label className="text-xs">
          Baseline start
          <CommitInput
            type="date"
            className="mt-1"
            disabled={!canEdit}
            value={s.baselineStart}
            onCommit={(text) => text && save({ baselineStart: text })}
          />
        </Label>
        <Label className="text-xs">
          Baseline periods
          <CommitInput
            type="number"
            min={1}
            className="mt-1"
            disabled={!canEdit}
            value={String(s.baselinePeriods)}
            onCommit={(text) => {
              const periods = whole(text, 1);
              if (periods !== undefined) save({ baselinePeriods: periods });
            }}
          />
        </Label>
        <div className="text-xs">
          <p className="font-medium">Baseline end</p>
          <p className="mt-2 text-sm">{fmt(periodEndDate(d, s.baselinePeriods))}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        The baseline feeds the burn-up and the evidence-based forecast, which arrive in the next
        release.
      </p>
      <div className="mt-5">
        <p className="text-sm font-medium">Organisation closure days</p>
        <p className="text-xs text-muted-foreground">
          From the organisation&apos;s holiday calendars, shared by every project. Edit them in{" "}
          <Link
            to="/settings/$section"
            params={{ section: "working-time" }}
            className="text-primary underline-offset-2 hover:underline"
          >
            Settings › Working time
          </Link>
          .
        </p>
        <ul className="mt-2 space-y-1 text-sm">
          {upcoming.map((c) => (
            <li key={c.id}>
              {c.name} · {fmt(toDate(c.start))}
            </li>
          ))}
          {!upcoming.length && (
            <li className="text-xs text-muted-foreground">No closure days coming up.</li>
          )}
        </ul>
      </div>
    </details>
  );
}
