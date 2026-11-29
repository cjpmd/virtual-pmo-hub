// Clinical safety (NHS-6), in Settings › Modules while the module is on: the acceptable residual
// rating new projects start with, the clinical risk matrix new hazards are rated on, and the
// lifecycle phase a project can't enter until its clinical safety is signed off (the go-live
// milestone gate works without it). Admins only; set_clinical_safety_settings checks again.
// Existing hazards keep the matrix they were rated on; existing projects keep their rating.
import { useEffect, useState } from "react";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { SettingsCard, useCanEditSettings } from "@/components/settings/settings-shell";
import { Button } from "@/components/ui/button";
import { DEFAULT_ACCEPTABLE_RATING, DEFAULT_MATRIX_KEY } from "@/data/clinical-safety";
import { useClinicalMatrices, useOrgClinicalSafetySettings } from "@/hooks/use-clinical-safety";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useModule } from "@/lib/modules";
import { useSettings } from "@/services/settings";

const selectClass =
  "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function ClinicalSafetySettings() {
  const enabled = useModule("clinical_safety");
  if (!enabled) return null;
  return <ClinicalSafetyCard />;
}

function ClinicalSafetyCard() {
  const settings = useSettings();
  const writable = useOrgWritable();
  const canEdit = useCanEditSettings("admin");
  const matrices = useClinicalMatrices();
  const save = useOrgClinicalSafetySettings();
  const stored = settings.modules.clinicalSafety;
  const current = {
    acceptableRating: stored?.acceptableRating ?? DEFAULT_ACCEPTABLE_RATING,
    matrixKey: stored?.matrixKey ?? DEFAULT_MATRIX_KEY,
    gatePhaseId: stored?.gatePhaseId ?? "",
  };
  const [draft, setDraft] = useState(current);
  const currentJson = JSON.stringify(current);
  useEffect(() => setDraft(JSON.parse(currentJson) as typeof current), [currentJson]);
  const disabled = !canEdit || !writable;
  // Lookup-scored matrices are the clinical ones; keep one entry per key (the organisation's own wins).
  // Ratings 1–5 need a lookup-scored matrix (a product-scored 5×5 runs to 25).
  const options = (matrices.data ?? []).filter(
    (m, i, all) => m.scoreMethod === "lookup" && all.findIndex((x) => x.key === m.key) === i,
  );

  return (
    <SettingsCard
      title="Clinical safety"
      description="Defaults for the hazard log and the go-live gate. Changing them never re-rates an existing hazard or changes an existing project's acceptable rating."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm">
          <span className="block text-xs font-medium text-muted-foreground">
            Acceptable residual rating for new projects
          </span>
          <select
            className={`${selectClass} mt-1 w-full`}
            value={draft.acceptableRating}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, acceptableRating: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
                {n === DEFAULT_ACCEPTABLE_RATING ? " (default)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-xs font-medium text-muted-foreground">
            Clinical risk matrix for new hazards
          </span>
          <select
            className={`${selectClass} mt-1 w-full`}
            value={draft.matrixKey}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, matrixKey: e.target.value })}
          >
            {options.map((m) => (
              <option key={m.id} value={m.key}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-xs font-medium text-muted-foreground">Gate phase</span>
          <select
            className={`${selectClass} mt-1 w-full`}
            value={draft.gatePhaseId}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, gatePhaseId: e.target.value })}
          >
            <option value="">No phase gate (go-live milestone only)</option>
            {settings.lifecycle.phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        A project where clinical safety applies can't record its go-live milestone, or move into the
        gate phase or later, until its Clinical Safety Case Report is approved and no open hazard is
        above its acceptable rating. Only future moves are blocked; projects already past the gate
        are listed in Governance › Clinical safety. Sample projects are exempt.
      </p>
      {canEdit && (
        <ReadOnlyTip readOnly={!writable}>
          <Button
            className="mt-3"
            disabled={!writable || JSON.stringify(draft) === currentJson || save.isPending}
            onClick={() =>
              save.mutate({
                acceptableRating: draft.acceptableRating,
                matrixKey: draft.matrixKey,
                gatePhaseId: draft.gatePhaseId || null,
              })
            }
          >
            Save clinical safety settings
          </Button>
        </ReadOnlyTip>
      )}
    </SettingsCard>
  );
}
