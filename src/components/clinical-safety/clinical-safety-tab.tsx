// Clinical safety (NHS-6): a project's Plan › Clinical safety tab. Shown only while the
// 'clinical_safety' module is on. Members read everything; project editors (contributor and above)
// set it up, keep the hazard log and draft documents; the project's Clinical Safety Officer (or a
// deputy CSO) signs documents off. Relaxing the gate needs the workspace PMO / admin or the CSO.
// The database checks every one of these again.
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { Field, selectClass } from "@/components/pathway/pathway-ui";
import { QueryState } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  canRelaxSettings,
  PATIENT_DATA_HINT,
  SAFETY_STANDARD_LABELS,
  SAFETY_STANDARDS,
  type SafetyStandard,
} from "@/data/clinical-safety";
import {
  useClinicalSafetyMutations,
  useCsoHolders,
  useProjectClinicalSafety,
} from "@/hooks/use-clinical-safety";
import { useMilestones } from "@/hooks/use-hierarchy";
import { useMembers } from "@/hooks/use-members";
import { useGovernanceRoleInfo } from "@/hooks/use-impact-assessments";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useCan } from "@/hooks/use-permissions";
import { useProjectEditPermissions } from "@/hooks/use-org-access";
import { formatDate } from "@/lib/format";
import { moduleName, useModule } from "@/lib/modules";
import type { ClinicalSafetyProject, Readiness } from "@/services/clinical-safety";
import { useSettings } from "@/services/settings";
import { HazardLog } from "./hazard-log";
import { SafetyDocuments } from "./safety-documents";

export function ClinicalSafetyTab({
  projectId,
  projectName,
  workspaceId,
}: {
  projectId: string;
  projectName: string;
  workspaceId: string;
}) {
  const enabled = useModule("clinical_safety");
  const data = useProjectClinicalSafety(projectId);
  // GL-31: a project shared for contribution is editable without a role in its workspace.
  const projectCanEdit = useProjectEditPermissions(projectId).canEdit;
  const canEdit = useCan("contributor", workspaceId) || projectCanEdit;
  if (!enabled) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Clinical safety is switched off for your organisation. An admin can switch it on in Settings
        › Modules; anything recorded before is kept.
      </p>
    );
  }
  return (
    <QueryState query={data}>
      {(value) =>
        value.settings ? (
          <div className="space-y-6">
            <ReadinessBanner readiness={value.readiness} settings={value.settings} />
            <SettingsCard settings={value.settings} canEdit={canEdit} />
            <HazardLog
              projectId={projectId}
              projectName={projectName}
              hazards={value.hazards}
              controls={value.controls}
              acceptable={value.settings.acceptableRating}
              canEdit={canEdit}
            />
            <SafetyDocuments
              projectId={projectId}
              settings={value.settings}
              documents={value.documents}
              steps={value.steps}
              canEdit={canEdit}
            />
          </div>
        ) : (
          <SetUp projectId={projectId} canEdit={canEdit} />
        )
      }
    </QueryState>
  );
}

function SetUp({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const writable = useOrgWritable();
  const { setUp } = useClinicalSafetyMutations(projectId);
  const [standard, setStandard] = useState<SafetyStandard>("dcb0160");
  return (
    <section className="rounded-lg border border-border/70 bg-card p-6 shadow-sm">
      <h2 className="font-display text-lg font-semibold">{moduleName("clinical_safety")}</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        For digital projects that affect patient care: a hazard log on the clinical risk matrix, a
        Clinical Risk Management Plan and Safety Case Report signed off by a Clinical Safety
        Officer, and a go-live gate until both are in place.
      </p>
      {canEdit ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Field label="Standard" className="w-72">
            <select
              className={selectClass}
              value={standard}
              onChange={(e) => setStandard(e.target.value as SafetyStandard)}
            >
              {SAFETY_STANDARDS.map((s) => (
                <option key={s} value={s}>
                  {SAFETY_STANDARD_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <ReadOnlyTip readOnly={!writable}>
            <Button
              disabled={!writable || setUp.isPending}
              onClick={() => setUp.mutate({ standard })}
            >
              Clinical safety applies to this project
            </Button>
          </ReadOnlyTip>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Clinical safety isn't set up for this project.
        </p>
      )}
    </section>
  );
}

/** Why nothing is blocked: sample projects are exempt whatever the project's own setting says. */
const ungatedReason = (settings: ClinicalSafetyProject) =>
  settings.isSample && settings.gateEnabled
    ? "Go-live isn't blocked here because this is a sample project."
    : "The go-live gate is switched off for this project.";

function ReadinessBanner({
  readiness,
  settings,
}: {
  readiness: Readiness | null;
  settings: ClinicalSafetyProject;
}) {
  if (!readiness || !settings.applies) {
    return (
      <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
        Clinical safety is marked as not applying to this project, so go-live isn't gated.
      </p>
    );
  }
  const live = !!settings.goLiveActual;
  if (readiness.ready) {
    return (
      <div className="flex items-start gap-2 rounded-md border border-emerald-600/40 bg-emerald-600/5 p-3 text-sm">
        <CheckCircle2
          aria-hidden
          className="mt-0.5 size-4 text-emerald-700 dark:text-emerald-300"
        />
        <span>
          <strong>Ready for go-live.</strong> The safety case is approved and no open hazard is
          above the acceptable rating ({settings.acceptableRating}).
          {!readiness.gated && ` ${ungatedReason(settings)}`}
        </span>
      </div>
    );
  }
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-md border border-amber-500/60 bg-amber-500/5 p-3 text-sm"
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4 text-amber-700 dark:text-amber-300" />
      <div>
        <strong>
          {live
            ? "Live without clinical safety sign-off."
            : readiness.gated
              ? "Go-live is blocked until clinical safety is signed off."
              : "Not ready for go-live."}
        </strong>
        {!live && !readiness.gated && (
          <p className="mt-1 text-muted-foreground">{ungatedReason(settings)}</p>
        )}
        <ul className="mt-1 list-disc pl-5">
          {readiness.blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        {live && (
          <p className="mt-1 text-muted-foreground">
            Go-live was recorded on {formatDate(settings.goLiveActual ?? undefined)}, before the
            gate applied or since a hazard changed. It's listed for the PMO in Governance › Clinical
            safety.
          </p>
        )}
      </div>
    </div>
  );
}

/** Clinical Safety Officers: holders and deputies of the role, with their names. */
function useCsoOptions() {
  const members = useMembers();
  const holders = useCsoHolders();
  const names = new Map((members.data ?? []).map((m) => [m.profileId, m.name]));
  return (holders.data ?? []).map((h) => ({
    id: h.profileId,
    name: `${names.get(h.profileId) ?? "Member"}${h.isDeputy ? " (deputy)" : ""}`,
  }));
}

function SettingsCard({
  settings,
  canEdit,
}: {
  settings: ClinicalSafetyProject;
  canEdit: boolean;
}) {
  const writable = useOrgWritable();
  const app = useSettings();
  const isPmo = useCan("pmo", settings.workspaceId);
  const roles = useGovernanceRoleInfo();
  const csos = useCsoOptions();
  const milestones = useMilestones([settings.projectId], settings.projectId);
  const { saveSettings } = useClinicalSafetyMutations(settings.projectId);
  const privileged = canRelaxSettings({
    isWorkspacePmo: isPmo,
    assignedCsoId: settings.csoProfileId,
    currentUserId: app.currentUserId,
  });
  const [draft, setDraft] = useState(() => draftOf(settings));
  useEffect(() => setDraft(draftOf(settings)), [settings]);
  const editable = canEdit && writable;
  const changed = JSON.stringify(draft) !== JSON.stringify(draftOf(settings));
  // Mirrors project_clinical_safety_guard: tightening is open to editors, relaxing isn't.
  const relaxes =
    (settings.applies && !draft.applies) ||
    (settings.gateEnabled && !draft.gateEnabled) ||
    draft.acceptableRating > settings.acceptableRating ||
    (!!settings.csoProfileId && draft.csoProfileId !== settings.csoProfileId) ||
    (!!settings.goLiveMilestoneId && draft.goLiveMilestoneId !== settings.goLiveMilestoneId);
  const blocked = relaxes && !privileged;
  const csoLabel = roles.data?.labels.get("clinical_safety_officer") ?? "Clinical Safety Officer";

  return (
    <section
      aria-labelledby="clinical-safety-settings"
      className="rounded-lg border border-border/70 bg-card p-6 shadow-sm"
    >
      <div className="flex items-start gap-2">
        <ShieldCheck aria-hidden className="mt-1 size-5 text-muted-foreground" />
        <div>
          <h2 id="clinical-safety-settings" className="font-display text-lg font-semibold">
            Clinical safety settings
          </h2>
          <p className="text-sm text-muted-foreground">
            {SAFETY_STANDARD_LABELS[settings.standard]}
            {settings.csoName
              ? ` · ${csoLabel}: ${settings.csoName}`
              : ` · No ${csoLabel} assigned`}
          </p>
        </div>
      </div>
      <form
        className="mt-4 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          saveSettings.mutate({
            id: settings.id,
            lastSeen: settings.updatedAt,
            edit: {
              applies: draft.applies,
              standard: draft.standard,
              csoProfileId: draft.csoProfileId || null,
              acceptableRating: draft.acceptableRating,
              gateEnabled: draft.gateEnabled,
              goLiveMilestoneId: draft.goLiveMilestoneId || null,
              notes: draft.notes,
            },
          });
        }}
      >
        <Field label="Standard">
          <select
            className={selectClass}
            disabled={!editable}
            value={draft.standard}
            onChange={(e) => setDraft({ ...draft, standard: e.target.value as SafetyStandard })}
          >
            {SAFETY_STANDARDS.map((s) => (
              <option key={s} value={s}>
                {SAFETY_STANDARD_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={csoLabel} hint="People holding the role in Settings › Governance roles.">
          <select
            className={selectClass}
            disabled={!editable}
            value={draft.csoProfileId}
            onChange={(e) => setDraft({ ...draft, csoProfileId: e.target.value })}
          >
            <option value="">Any {csoLabel}</option>
            {csos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Go-live milestone"
          hint="Recording its actual date is blocked until clinical safety is signed off."
        >
          <select
            className={selectClass}
            disabled={!editable}
            value={draft.goLiveMilestoneId}
            onChange={(e) => setDraft({ ...draft, goLiveMilestoneId: e.target.value })}
          >
            <option value="">Not set</option>
            {(milestones.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.ref} · {m.title}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Acceptable residual rating"
          hint="Open hazards rated above this block go-live."
        >
          <select
            className={selectClass}
            disabled={!editable}
            value={draft.acceptableRating}
            onChange={(e) => setDraft({ ...draft, acceptableRating: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            disabled={!editable}
            checked={draft.gateEnabled}
            onChange={(e) => setDraft({ ...draft, gateEnabled: e.target.checked })}
          />
          Block go-live until signed off
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            disabled={!editable}
            checked={draft.applies}
            onChange={(e) => setDraft({ ...draft, applies: e.target.checked })}
          />
          Clinical safety applies to this project
        </label>
        <Field label="Notes" hint={PATIENT_DATA_HINT} className="sm:col-span-2">
          <Textarea
            disabled={!editable}
            value={draft.notes}
            maxLength={4000}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </Field>
        {editable && (
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              disabled={!changed || blocked || saveSettings.isPending}
            >
              Save settings
            </Button>
            {blocked && (
              <span className="text-sm text-muted-foreground">
                Only the workspace PMO, an admin or the project's {csoLabel} can relax these
                settings.
              </span>
            )}
          </div>
        )}
      </form>
    </section>
  );
}

const draftOf = (s: ClinicalSafetyProject) => ({
  applies: s.applies,
  standard: s.standard,
  csoProfileId: s.csoProfileId ?? "",
  acceptableRating: s.acceptableRating,
  gateEnabled: s.gateEnabled,
  goLiveMilestoneId: s.goLiveMilestoneId ?? "",
  notes: s.notes,
});
