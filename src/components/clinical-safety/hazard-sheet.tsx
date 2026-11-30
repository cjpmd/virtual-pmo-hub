// Clinical safety (NHS-6): one hazard in a sheet: its details and ratings on the clinical matrix
// (previewed as you choose, worked out again by the database), its additional controls, and its
// history. A new hazard is rated on the organisation's clinical matrix.
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Field, selectClass } from "@/components/pathway/pathway-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  CONTROL_STATUS_LABELS,
  CONTROL_STATUSES,
  HAZARD_STATUS_LABELS,
  HAZARD_STATUSES,
  hazardProblems,
  HISTORY_ACTIONS,
  historyLines,
  matrixBand,
  matrixScore,
  PATIENT_DATA_HINT,
  type ClinicalMatrix,
  type ControlStatus,
  type HazardStatus,
} from "@/data/clinical-safety";
import {
  useClinicalMatrices,
  useClinicalSafetyMutations,
  useHazardHistory,
  useOwnerOptions,
} from "@/hooks/use-clinical-safety";
import { formatDate } from "@/lib/format";
import type { ControlInput, Hazard, HazardControl, HazardInput } from "@/services/clinical-safety";
import { RatingChip } from "./hazard-log";

const blank = (): HazardInput => ({
  title: "",
  description: "",
  causes: "",
  effect: "",
  potentialHarm: "",
  existingControls: "",
  initialSeverity: 0,
  initialLikelihood: 0,
  residualSeverity: null,
  residualLikelihood: null,
  status: "open",
  statusReason: "",
  ownerId: null,
  source: "internal",
  supplierRef: "",
  reviewedOn: null,
});

const fromHazard = (h: Hazard): HazardInput => ({
  title: h.title,
  description: h.description ?? "",
  causes: h.causes ?? "",
  effect: h.effect ?? "",
  potentialHarm: h.potentialHarm ?? "",
  existingControls: h.existingControls ?? "",
  initialSeverity: h.initialSeverity,
  initialLikelihood: h.initialLikelihood,
  residualSeverity: h.residualSeverity,
  residualLikelihood: h.residualLikelihood,
  status: h.status,
  statusReason: h.statusReason ?? "",
  ownerId: h.ownerId,
  source: h.source,
  supplierRef: h.supplierRef ?? "",
  reviewedOn: h.reviewedOn,
});

export function HazardSheet({
  open,
  projectId,
  hazard,
  controls,
  canEdit,
  onClose,
}: {
  open: boolean;
  projectId: string;
  /** Null = a new hazard. */
  hazard: Hazard | null;
  controls: HazardControl[];
  canEdit: boolean;
  onClose: () => void;
}) {
  const matrices = useClinicalMatrices();
  const matrix = hazard
    ? (matrices.data?.find((m) => m.id === hazard.matrixId) ?? null)
    : (matrices.data?.[0] ?? null);
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{hazard ? `${hazard.ref} · ${hazard.title}` : "New hazard"}</SheetTitle>
          <SheetDescription>
            {matrix ? `Rated on ${matrix.name}.` : "Loading the clinical risk matrix…"}{" "}
            {PATIENT_DATA_HINT}
          </SheetDescription>
        </SheetHeader>
        {matrix && (
          <HazardForm
            key={hazard?.id ?? "new"}
            projectId={projectId}
            hazard={hazard}
            matrix={matrix}
            canEdit={canEdit}
            onDone={onClose}
          />
        )}
        {hazard && (
          <>
            <Controls
              projectId={projectId}
              hazardId={hazard.id}
              controls={controls}
              canEdit={canEdit}
            />
            <History hazardId={hazard.id} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function LevelSelect({
  label,
  levels,
  value,
  disabled,
  optional,
  onChange,
}: {
  label: string;
  levels: ClinicalMatrix["likelihood"];
  value: number | null;
  disabled: boolean;
  optional?: boolean;
  onChange: (value: number | null) => void;
}) {
  return (
    <Field label={label}>
      <select
        className={selectClass}
        disabled={disabled}
        value={value ?? 0}
        onChange={(e) => onChange(Number(e.target.value) || null)}
      >
        <option value={0}>{optional ? "Not assessed yet" : "Choose…"}</option>
        {levels.map((l) => (
          <option key={l.value} value={l.value}>
            {l.value} · {l.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function HazardForm({
  projectId,
  hazard,
  matrix,
  canEdit,
  onDone,
}: {
  projectId: string;
  hazard: Hazard | null;
  matrix: ClinicalMatrix;
  canEdit: boolean;
  onDone: () => void;
}) {
  const mutations = useClinicalSafetyMutations(projectId);
  const owners = useOwnerOptions();
  const [draft, setDraft] = useState<HazardInput>(() => (hazard ? fromHazard(hazard) : blank()));
  useEffect(() => setDraft(hazard ? fromHazard(hazard) : blank()), [hazard]);
  const set = <K extends keyof HazardInput>(key: K, value: HazardInput[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const problems = hazardProblems({
    ...draft,
    initialSeverity: draft.initialSeverity || null,
    initialLikelihood: draft.initialLikelihood || null,
  });
  const initial = matrixScore(matrix, draft.initialLikelihood, draft.initialSeverity);
  const residual = matrixScore(matrix, draft.residualLikelihood, draft.residualSeverity);
  const pending = mutations.addHazard.isPending || mutations.saveHazard.isPending;
  const text = (
    key: "description" | "causes" | "effect" | "potentialHarm" | "existingControls",
    label: string,
  ) => (
    <Field label={label}>
      <Textarea
        disabled={!canEdit}
        value={draft[key]}
        maxLength={8000}
        rows={2}
        onChange={(e) => set(key, e.target.value)}
      />
    </Field>
  );

  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (problems.length) return;
        if (hazard)
          mutations.saveHazard.mutate(
            { id: hazard.id, hazard: draft, lastSeen: hazard.updatedAt },
            { onSuccess: onDone },
          );
        else mutations.addHazard.mutate(draft, { onSuccess: onDone });
      }}
    >
      <Field label="Hazard">
        <Input
          disabled={!canEdit}
          value={draft.title}
          maxLength={300}
          onChange={(e) => set("title", e.target.value)}
        />
      </Field>
      {text("description", "Description")}
      <div className="grid gap-4 sm:grid-cols-2">
        {text("causes", "Cause(s)")}
        {text("effect", "Effect")}
      </div>
      {text("potentialHarm", "Potential harm")}
      {text("existingControls", "Existing controls")}

      <fieldset className="rounded-md border p-3">
        <legend className="px-1 text-sm font-medium">Initial risk</legend>
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <LevelSelect
            label="Severity"
            levels={matrix.severity}
            value={draft.initialSeverity || null}
            disabled={!canEdit}
            onChange={(v) => set("initialSeverity", v ?? 0)}
          />
          <LevelSelect
            label="Likelihood"
            levels={matrix.likelihood}
            value={draft.initialLikelihood || null}
            disabled={!canEdit}
            onChange={(v) => set("initialLikelihood", v ?? 0)}
          />
          <div className="pb-2" aria-live="polite">
            Rating{" "}
            <RatingChip
              rating={initial}
              label={matrixBand(matrix, initial)?.label}
              colour={matrixBand(matrix, initial)?.colour}
            />
          </div>
        </div>
      </fieldset>
      <fieldset className="rounded-md border p-3">
        <legend className="px-1 text-sm font-medium">
          Residual risk (after additional controls)
        </legend>
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <LevelSelect
            label="Severity"
            levels={matrix.severity}
            value={draft.residualSeverity}
            disabled={!canEdit}
            optional
            onChange={(v) => set("residualSeverity", v)}
          />
          <LevelSelect
            label="Likelihood"
            levels={matrix.likelihood}
            value={draft.residualLikelihood}
            disabled={!canEdit}
            optional
            onChange={(v) => set("residualLikelihood", v)}
          />
          <div className="pb-2" aria-live="polite">
            Rating{" "}
            <RatingChip
              rating={residual}
              label={matrixBand(matrix, residual)?.label}
              colour={matrixBand(matrix, residual)?.colour}
            />
          </div>
        </div>
        {residual !== null && (
          <p className="mt-2 text-xs text-muted-foreground">
            {matrixBand(matrix, residual)?.label}
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status">
          <select
            className={selectClass}
            disabled={!canEdit}
            value={draft.status}
            onChange={(e) => set("status", e.target.value as HazardStatus)}
          >
            {HAZARD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {HAZARD_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Hazard owner">
          <select
            className={selectClass}
            disabled={!canEdit}
            value={draft.ownerId ?? ""}
            onChange={(e) => set("ownerId", e.target.value || null)}
          >
            <option value="">Not set</option>
            {(owners.data ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        {(draft.status === "closed" || draft.status === "transferred") && (
          <Field
            label={draft.status === "closed" ? "Why it's closed" : "Transferred to, and why"}
            className="sm:col-span-2"
          >
            <Textarea
              disabled={!canEdit}
              value={draft.statusReason}
              maxLength={2000}
              rows={2}
              onChange={(e) => set("statusReason", e.target.value)}
            />
          </Field>
        )}
        <Field label="Source">
          <select
            className={selectClass}
            disabled={!canEdit}
            value={draft.source}
            onChange={(e) => set("source", e.target.value as "internal" | "supplier")}
          >
            <option value="internal">Internal</option>
            <option value="supplier">Supplier hazard log</option>
          </select>
        </Field>
        {draft.source === "supplier" && (
          <Field label="Supplier reference">
            <Input
              disabled={!canEdit}
              value={draft.supplierRef}
              maxLength={200}
              onChange={(e) => set("supplierRef", e.target.value)}
            />
          </Field>
        )}
        <Field label="Last reviewed">
          <Input
            type="date"
            disabled={!canEdit}
            value={draft.reviewedOn ?? ""}
            onChange={(e) => set("reviewedOn", e.target.value || null)}
          />
        </Field>
      </div>

      {canEdit && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!!problems.length || pending}>
            {hazard ? "Save hazard" : "Add hazard"}
          </Button>
          {!!problems.length && (
            <span className="text-sm text-muted-foreground">Needs {problems.join(", ")}.</span>
          )}
        </div>
      )}
    </form>
  );
}

const blankControl = (): ControlInput => ({
  description: "",
  ownerId: null,
  status: "planned",
  evidence: "",
  dueDate: null,
});

function Controls({
  projectId,
  hazardId,
  controls,
  canEdit,
}: {
  projectId: string;
  hazardId: string;
  controls: HazardControl[];
  canEdit: boolean;
}) {
  const mutations = useClinicalSafetyMutations(projectId);
  const owners = useOwnerOptions();
  const [draft, setDraft] = useState<ControlInput>(blankControl);
  const ownerName = (id: string | null) =>
    owners.data?.find((o) => o.id === id)?.name ?? "No owner";
  return (
    <section aria-labelledby="hazard-controls" className="mt-8 space-y-3">
      <h3 id="hazard-controls" className="font-display text-base font-semibold">
        Additional controls
      </h3>
      {controls.length ? (
        <ul className="space-y-2">
          {controls.map((c) => (
            <li key={c.id} className="rounded-md border p-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium">{c.description}</p>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove control: ${c.description}`}
                    onClick={() => mutations.removeControl.mutate(c.id)}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                )}
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <select
                  aria-label="Control status"
                  className={selectClass}
                  disabled={!canEdit}
                  value={c.status}
                  onChange={(e) =>
                    mutations.saveControl.mutate({
                      id: c.id,
                      lastSeen: c.updatedAt,
                      control: {
                        ...c,
                        evidence: c.evidence ?? "",
                        status: e.target.value as ControlStatus,
                      },
                    })
                  }
                >
                  {CONTROL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {CONTROL_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
                <span className="self-center text-muted-foreground">{ownerName(c.ownerId)}</span>
                <span className="self-center text-muted-foreground">
                  {c.dueDate ? `Due ${formatDate(c.dueDate)}` : "No due date"}
                </span>
              </div>
              <Textarea
                aria-label="Evidence"
                className="mt-2"
                rows={1}
                disabled={!canEdit}
                defaultValue={c.evidence ?? ""}
                placeholder="Evidence (test script, training record, document reference)"
                maxLength={4000}
                onBlur={(e) => {
                  if ((c.evidence ?? "") === e.target.value.trim()) return;
                  mutations.saveControl.mutate({
                    id: c.id,
                    lastSeen: c.updatedAt,
                    control: { ...c, evidence: e.target.value },
                  });
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No additional controls yet.</p>
      )}
      {canEdit && (
        <form
          className="grid gap-2 rounded-md border border-dashed p-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.description.trim()) return;
            mutations.addControl.mutate(
              { hazardId, control: draft, sortOrder: controls.length },
              { onSuccess: () => setDraft(blankControl()) },
            );
          }}
        >
          <Field label="New control" className="sm:col-span-2">
            <Input
              value={draft.description}
              maxLength={4000}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </Field>
          <Field label="Owner">
            <select
              className={selectClass}
              value={draft.ownerId ?? ""}
              onChange={(e) => setDraft({ ...draft, ownerId: e.target.value || null })}
            >
              <option value="">Not set</option>
              {(owners.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Due">
            <Input
              type="date"
              value={draft.dueDate ?? ""}
              onChange={(e) => setDraft({ ...draft, dueDate: e.target.value || null })}
            />
          </Field>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={!draft.description.trim() || mutations.addControl.isPending}
            >
              Add control
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

function History({ hazardId }: { hazardId: string }) {
  const history = useHazardHistory(hazardId);
  return (
    <section aria-labelledby="hazard-history" className="mt-8">
      <h3 id="hazard-history" className="font-display text-base font-semibold">
        History
      </h3>
      {history.data?.length ? (
        <ol className="mt-2 space-y-2 text-sm">
          {history.data.map((entry) => (
            <li key={entry.id} className="border-l-2 pl-3">
              <span className="font-medium">{HISTORY_ACTIONS[entry.action] ?? entry.action}</span>{" "}
              <span className="text-muted-foreground">
                {formatDate(entry.changedAt.slice(0, 10))}
              </span>
              <ul className="text-muted-foreground">
                {historyLines(entry.action, entry.changes).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          {history.isPending ? "Loading…" : "No history yet."}
        </p>
      )}
    </section>
  );
}
