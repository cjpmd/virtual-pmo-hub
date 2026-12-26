// Raise an assumption or a change request: from a project or programme page (its scope is given) or
// from a register (pick the project). Contributors only; the database checks again.
import { Plus } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { FormProblem, FormRow, nativeSelect } from "@/components/form-row";
import { ReadOnlyTip } from "@/components/org-access-banner";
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
import { useGovernanceMutations } from "@/hooks/use-governance";
import { useMyResourceId } from "@/hooks/use-hierarchy";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useWorkspaceRoles } from "@/hooks/use-permissions";
import { addDaysIso } from "@/lib/today";
import { currencySymbol } from "@/lib/format";
import { atLeast } from "@/services/auth";
import type { GovernanceData, RecordScope } from "@/services/decisions";
import { errorMessage } from "@/services/service-error";

type Data = Pick<GovernanceData, "projects" | "people" | "changeTypes">;

/** The projects a new record can be raised on from a register: where the user can contribute. */
function useRaisableProjects(data: Data) {
  const roles = useWorkspaceRoles().data ?? [];
  const mine = new Set(
    roles.filter((row) => atLeast(row.role, "contributor")).map((row) => row.workspaceId),
  );
  return data.projects.filter((project) => mine.has(project.workspaceId));
}

interface RaiseProps {
  data: Data;
  /** The project or programme it belongs to; without one the form asks for the project. */
  scope?: RecordScope | undefined;
  /** Whether the user can add here. Registers leave it out: having a project to pick decides. */
  canRaise?: boolean;
}

function RaiseButton({
  label,
  allowed,
  children,
}: {
  label: string;
  allowed: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const writable = useOrgWritable();
  if (!allowed) return null;
  return (
    <>
      <ReadOnlyTip readOnly={!writable}>
        <Button size="sm" disabled={!writable} onClick={() => setOpen(true)}>
          <Plus />
          {label}
        </Button>
      </ReadOnlyTip>
      {open && children(() => setOpen(false))}
    </>
  );
}

function ProjectRow({
  projects,
  value,
  onChange,
}: {
  projects: Data["projects"];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <FormRow label="Project">
      <select
        className={nativeSelect}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Choose a project</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.code} · {project.name}
          </option>
        ))}
      </select>
    </FormRow>
  );
}

function PersonRow({
  label,
  people,
  value,
  onChange,
}: {
  label: string;
  people: Data["people"];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <FormRow label={label}>
      <select
        className={nativeSelect}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Unassigned</option>
        {people.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    </FormRow>
  );
}

function RaiseDialog({
  title,
  description,
  submitLabel,
  pending,
  problem,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  description: string;
  submitLabel: string;
  pending: boolean;
  problem: string;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
          <FormProblem>{problem}</FormProblem>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RaiseAssumptionButton({ data, scope, canRaise }: RaiseProps) {
  const projects = useRaisableProjects(data);
  return (
    <RaiseButton label="New assumption" allowed={canRaise ?? (!!scope || projects.length > 0)}>
      {(close) => <AssumptionForm data={data} projects={projects} scope={scope} onClose={close} />}
    </RaiseButton>
  );
}

function AssumptionForm({
  data,
  projects,
  scope,
  onClose,
}: {
  data: Data;
  projects: Data["projects"];
  scope: RecordScope | undefined;
  onClose: () => void;
}) {
  const { createAssumption } = useGovernanceMutations();
  const me = useMyResourceId();
  const [projectId, setProjectId] = useState("");
  const [assumption, setAssumption] = useState("");
  const [rationale, setRationale] = useState("");
  const [validationDate, setValidationDate] = useState(() => addDaysIso(30));
  const [owner, setOwner] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const save = () => {
    const where = scope ?? (projectId ? { projectId } : null);
    if (!where) return setProblem("Choose the project it belongs to.");
    setProblem("");
    createAssumption.mutate(
      {
        scope: where,
        assumption,
        rationale,
        validationDate: validationDate || null,
        ownerId: (owner ?? me) || null,
      },
      {
        onSuccess: () => {
          toast.success("Assumption added");
          onClose();
        },
        onError: (error) => setProblem(errorMessage(error)),
      },
    );
  };
  return (
    <RaiseDialog
      title="New assumption"
      description="Something the plan relies on that hasn't been confirmed yet."
      submitLabel="Add assumption"
      pending={createAssumption.isPending}
      problem={problem}
      onSubmit={save}
      onClose={onClose}
    >
      {!scope && <ProjectRow projects={projects} value={projectId} onChange={setProjectId} />}
      <FormRow label="What is being assumed?">
        <Textarea
          rows={2}
          autoFocus={!!scope}
          value={assumption}
          onChange={(event) => setAssumption(event.target.value)}
        />
      </FormRow>
      <FormRow label="Why it's reasonable">
        <Textarea
          rows={2}
          value={rationale}
          onChange={(event) => setRationale(event.target.value)}
        />
      </FormRow>
      <div className="grid gap-4 sm:grid-cols-2">
        <PersonRow
          label="Owner"
          people={data.people}
          value={owner ?? me ?? ""}
          onChange={setOwner}
        />
        <FormRow label="Confirm by">
          <Input
            type="date"
            value={validationDate}
            onChange={(event) => setValidationDate(event.target.value)}
          />
        </FormRow>
      </div>
    </RaiseDialog>
  );
}

export function RaiseChangeButton({ data, scope, canRaise }: RaiseProps) {
  const projects = useRaisableProjects(data);
  return (
    <RaiseButton label="New change request" allowed={canRaise ?? (!!scope || projects.length > 0)}>
      {(close) => <ChangeForm data={data} projects={projects} scope={scope} onClose={close} />}
    </RaiseButton>
  );
}

function ChangeForm({
  data,
  projects,
  scope,
  onClose,
}: {
  data: Data;
  projects: Data["projects"];
  scope: RecordScope | undefined;
  onClose: () => void;
}) {
  const { createChange } = useGovernanceMutations();
  const me = useMyResourceId();
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [typeId, setTypeId] = useState(data.changeTypes[0]?.id ?? "");
  const [cost, setCost] = useState("");
  const [days, setDays] = useState("");
  const [requestedBy, setRequestedBy] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const save = () => {
    const where = scope ?? (projectId ? { projectId } : null);
    if (!where) return setProblem("Choose the project it changes.");
    setProblem("");
    createChange.mutate(
      {
        scope: where,
        title,
        typeId,
        costImpact: Number(cost),
        scheduleImpactDays: Number(days),
        requestedById: (requestedBy ?? me) || null,
      },
      {
        onSuccess: () => {
          toast.success("Change request raised");
          onClose();
        },
        onError: (error) => setProblem(errorMessage(error)),
      },
    );
  };
  return (
    <RaiseDialog
      title="New change request"
      description="It starts as Proposed. Approve or reject it on Governance › Changes."
      submitLabel="Raise change request"
      pending={createChange.isPending}
      problem={problem}
      onSubmit={save}
      onClose={onClose}
    >
      {!scope && <ProjectRow projects={projects} value={projectId} onChange={setProjectId} />}
      <FormRow label="What should change?">
        <Input
          autoFocus={!!scope}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </FormRow>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormRow label="Type">
          <select
            className={nativeSelect}
            value={typeId}
            onChange={(event) => setTypeId(event.target.value)}
          >
            {data.changeTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
        </FormRow>
        <PersonRow
          label="Requested by"
          people={data.people}
          value={requestedBy ?? me ?? ""}
          onChange={setRequestedBy}
        />
        <FormRow
          label={`Cost impact (${currencySymbol()})`}
          hint="Use a minus sign for a saving. Blank means none."
        >
          <Input
            type="number"
            step="any"
            value={cost}
            onChange={(event) => setCost(event.target.value)}
          />
        </FormRow>
        <FormRow label="Schedule impact (days)" hint="Use a minus sign if it finishes earlier.">
          <Input
            type="number"
            step={1}
            value={days}
            onChange={(event) => setDays(event.target.value)}
          />
        </FormRow>
      </div>
    </RaiseDialog>
  );
}
