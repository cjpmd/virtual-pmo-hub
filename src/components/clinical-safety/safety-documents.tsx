// Clinical safety (NHS-6): the project's safety documents (Clinical Risk Management Plan, Clinical
// Safety Case Report, Hazard Log issues), versioned. A draft is written here (a summary and/or an
// attached project file), submitted for CSO sign-off (which freezes the hazard log on the safety
// case and hazard log), and decided by the project's CSO or a deputy CSO. Approving a version
// supersedes the kind's earlier approved one.
import { useEffect, useState } from "react";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { Field, selectClass } from "@/components/pathway/pathway-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DOCUMENT_KIND_LABELS,
  DOCUMENT_KINDS,
  DOCUMENT_STATUS_LABELS,
  canSignOff,
  EDITABLE_DOCUMENT_STATUSES,
  PATIENT_DATA_HINT,
  type SafetyDocumentKind,
  type SafetyDocumentStatus,
} from "@/data/clinical-safety";
import {
  useClinicalSafetyMutations,
  useCsoHolders,
  useProjectFiles,
} from "@/hooks/use-clinical-safety";
import { useOrgWritable } from "@/hooks/use-org-access";
import { formatDate } from "@/lib/format";
import type { ClinicalSafetyProject, SafetyDocument, SafetyStep } from "@/services/clinical-safety";
import { useSettings } from "@/services/settings";

const STATUS_TONE: Record<SafetyDocumentStatus, string> = {
  draft: "border-border text-muted-foreground",
  in_review: "border-amber-500/60 text-amber-800 dark:text-amber-300",
  approved: "border-emerald-600/60 text-emerald-800 dark:text-emerald-300",
  rejected: "border-red-600/60 text-red-800 dark:text-red-300",
  superseded: "border-border text-muted-foreground line-through",
};

export function DocumentStatusChip({ status }: { status: SafetyDocumentStatus }) {
  return (
    <span
      className={`inline-flex rounded border px-1.5 py-0.5 text-xs font-medium ${STATUS_TONE[status]}`}
    >
      {DOCUMENT_STATUS_LABELS[status]}
    </span>
  );
}

export function SafetyDocuments({
  projectId,
  settings,
  documents,
  steps,
  canEdit,
}: {
  projectId: string;
  settings: ClinicalSafetyProject;
  documents: SafetyDocument[];
  steps: SafetyStep[];
  canEdit: boolean;
}) {
  return (
    <section
      aria-labelledby="safety-documents-heading"
      className="rounded-lg border border-border/70 bg-card p-6 shadow-sm"
    >
      <h2 id="safety-documents-heading" className="font-display text-lg font-semibold">
        Safety documents and CSO sign-off
      </h2>
      <p className="text-sm text-muted-foreground">
        Each document is versioned; the Clinical Safety Officer signs off each version. Go-live
        needs an approved Clinical Safety Case Report.
      </p>
      <div className="mt-4 space-y-4">
        {DOCUMENT_KINDS.map((kind) => (
          <KindCard
            key={kind}
            kind={kind}
            projectId={projectId}
            settings={settings}
            versions={documents
              .filter((d) => d.kind === kind)
              .sort((a, b) => b.version - a.version)}
            steps={steps}
            canEdit={canEdit}
          />
        ))}
      </div>
    </section>
  );
}

function KindCard({
  kind,
  projectId,
  settings,
  versions,
  steps,
  canEdit,
}: {
  kind: SafetyDocumentKind;
  projectId: string;
  settings: ClinicalSafetyProject;
  versions: SafetyDocument[];
  steps: SafetyStep[];
  canEdit: boolean;
}) {
  const writable = useOrgWritable();
  const { startVersion } = useClinicalSafetyMutations(projectId);
  const open = versions.find(
    (v) => v.status === "draft" || v.status === "in_review" || v.status === "rejected",
  );
  const approved = versions.find((v) => v.status === "approved");
  const history = versions.filter((v) => v !== open);
  return (
    <div className="rounded-md border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">{DOCUMENT_KIND_LABELS[kind]}</h3>
          <p className="text-sm text-muted-foreground">
            {approved
              ? `Version ${approved.version} approved ${formatDate(approved.decidedAt?.slice(0, 10))}`
              : "No approved version yet"}
          </p>
        </div>
        {!open && canEdit && (
          <ReadOnlyTip readOnly={!writable}>
            <Button
              size="sm"
              variant="outline"
              disabled={!writable || startVersion.isPending}
              onClick={() => startVersion.mutate({ kind, summary: approved?.summary })}
            >
              {versions.length ? "Start a new version" : "Start version 1"}
            </Button>
          </ReadOnlyTip>
        )}
      </div>
      {open && (
        <OpenVersion
          doc={open}
          projectId={projectId}
          settings={settings}
          step={steps.find((s) => s.gateId === open.gateId) ?? null}
          canEdit={canEdit && writable}
        />
      )}
      {!!history.length && (
        <ul className="mt-3 space-y-1 text-sm">
          {history.map((v) => {
            const step = steps.find((s) => s.gateId === v.gateId);
            return (
              <li key={v.id} className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums">v{v.version}</span>
                <DocumentStatusChip status={v.status} />
                <span className="text-muted-foreground">{v.title}</span>
                {step?.comment && <span className="text-muted-foreground">· “{step.comment}”</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function OpenVersion({
  doc,
  projectId,
  settings,
  step,
  canEdit,
}: {
  doc: SafetyDocument;
  projectId: string;
  settings: ClinicalSafetyProject;
  step: SafetyStep | null;
  canEdit: boolean;
}) {
  const app = useSettings();
  const csos = useCsoHolders();
  const files = useProjectFiles(projectId);
  const { saveDocument, submit, deleteDraft } = useClinicalSafetyMutations(projectId);
  const [title, setTitle] = useState(doc.title);
  const [summary, setSummary] = useState(doc.summary);
  const [file, setFile] = useState(doc.documentId ?? "");
  const [deciding, setDeciding] = useState<"approved" | "rejected" | null>(null);
  useEffect(() => {
    setTitle(doc.title);
    setSummary(doc.summary);
    setFile(doc.documentId ?? "");
  }, [doc]);
  const editable = canEdit && EDITABLE_DOCUMENT_STATUSES.includes(doc.status);
  const edit = { title, summary, documentId: file || null };
  const changed =
    title !== doc.title || summary !== doc.summary || (file || null) !== doc.documentId;
  const mine = (csos.data ?? []).find((h) => h.profileId === app.currentUserId);
  const mayDecide =
    doc.status === "in_review" &&
    !!step &&
    step.decision === null &&
    canSignOff({
      holdsRole: !!mine,
      isDeputy: !!mine?.isDeputy,
      assignedCsoId: settings.csoProfileId,
      currentUserId: app.currentUserId,
    });

  return (
    <div className="mt-3 space-y-3 rounded-md bg-muted/40 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="tabular-nums font-medium">Version {doc.version}</span>
        <DocumentStatusChip status={doc.status} />
        {doc.status === "rejected" && step?.comment && (
          <span className="text-muted-foreground">Returned: “{step.comment}”</span>
        )}
        {doc.status === "in_review" && doc.submittedAt && (
          <span className="text-muted-foreground">
            Submitted {formatDate(doc.submittedAt.slice(0, 10))}
            {doc.hazardSnapshot ? ` with ${doc.hazardSnapshot.length} hazards frozen` : ""}
          </span>
        )}
      </div>
      <Field label="Title">
        <Input
          disabled={!editable}
          value={title}
          maxLength={300}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field label="Summary" hint={PATIENT_DATA_HINT}>
        <Textarea
          disabled={!editable}
          rows={4}
          value={summary}
          maxLength={20000}
          onChange={(e) => setSummary(e.target.value)}
        />
      </Field>
      <Field label="Attached file" hint="A file already uploaded to this project.">
        <select
          className={selectClass}
          disabled={!editable}
          value={file}
          onChange={(e) => setFile(e.target.value)}
        >
          <option value="">None</option>
          {(files.data ?? []).map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex flex-wrap gap-2">
        {editable && (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={!changed || saveDocument.isPending}
              onClick={() => saveDocument.mutate({ id: doc.id, edit, lastSeen: doc.updatedAt })}
            >
              Save draft
            </Button>
            <Button
              size="sm"
              disabled={submit.isPending || (!summary.trim() && !file)}
              onClick={() => submit.mutate({ id: doc.id, edit, lastSeen: doc.updatedAt })}
            >
              Submit for CSO sign-off
            </Button>
            {doc.status === "draft" && !doc.gateId && (
              <Button size="sm" variant="ghost" onClick={() => deleteDraft.mutate(doc.id)}>
                Delete draft
              </Button>
            )}
          </>
        )}
        {mayDecide && (
          <>
            <Button size="sm" onClick={() => setDeciding("approved")}>
              Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDeciding("rejected")}>
              Reject
            </Button>
          </>
        )}
      </div>
      {doc.status === "in_review" && !mayDecide && (
        <p className="text-sm text-muted-foreground">
          Awaiting sign-off by{" "}
          {settings.csoName ?? `a ${step?.roleLabel ?? "Clinical Safety Officer"}`}.
        </p>
      )}
      {step && deciding && (
        <DecideDialog
          projectId={projectId}
          stepId={step.stepId}
          decision={deciding}
          title={`${DOCUMENT_KIND_LABELS[doc.kind]} v${doc.version}`}
          onClose={() => setDeciding(null)}
        />
      )}
    </div>
  );
}

function DecideDialog({
  projectId,
  stepId,
  decision,
  title,
  onClose,
}: {
  projectId: string;
  stepId: string;
  decision: "approved" | "rejected";
  title: string;
  onClose: () => void;
}) {
  const { decide } = useClinicalSafetyMutations(projectId);
  const [comment, setComment] = useState("");
  const needsReason = decision === "rejected";
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {decision === "approved" ? "Approve" : "Reject"} {title}
          </DialogTitle>
          <DialogDescription>
            {decision === "approved"
              ? "Your sign-off is recorded with the version. Approving supersedes the earlier approved version."
              : "Say what needs to change. The team can revise this version and submit it again."}
          </DialogDescription>
        </DialogHeader>
        <Field label={needsReason ? "Reason" : "Comment (optional)"}>
          <Textarea value={comment} maxLength={4000} onChange={(e) => setComment(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={decide.isPending || (needsReason && !comment.trim())}
            onClick={() => decide.mutate({ stepId, decision, comment }, { onSuccess: onClose })}
          >
            {decision === "approved" ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
