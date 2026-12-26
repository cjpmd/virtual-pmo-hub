// Create, edit, close/reopen and archive portfolios, programmes and projects, on Supabase.
// Buttons only appear for people whose role allows the action (RLS is the real check):
// portfolios need PMO; programmes and projects need manager in the workspace.
import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Archive,
  Check,
  CircleSlash,
  FolderOpen,
  MoreHorizontal,
  PackageCheck,
  Pencil,
  Plus,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Priority, ProjectTier } from "@/data/types";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { useBenefits } from "@/hooks/use-benefits";
import { useEntityMutations } from "@/hooks/use-entities";
import { usePeople, usePhases, usePortfolioNames, useProgrammesLight } from "@/hooks/use-hierarchy";
import { useOrgWritable } from "@/hooks/use-org-access";
import { useCan, useWorkspaceRoles } from "@/hooks/use-permissions";
import { ReadOnlyTip } from "@/components/org-access-banner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { TIER_LOCKED_TIP, tierOptions, tierReasonError } from "@/lib/project-tier";
import { getTierDefinitions } from "@/services/gates";
import { useSettings } from "@/services/settings";
import { useWorkspaces } from "@/hooks/use-workspaces";
import { ArchivedWorkspaceBadge } from "@/components/workspace-badge";
import { SampleBadge } from "@/components/sample-badge";
import { currencySymbol, formatCurrency } from "@/lib/format";
import { atLeast } from "@/services/auth";
import { getHandoverCandidates } from "@/services/benefits-value";
import type { Kind } from "@/services/entities";
import type { PortfolioSummary, ProgrammeSummary, ProjectSummary } from "@/services/hierarchy";
import type { ProjectStateLabel } from "@/services/labels";
import { cn } from "@/lib/utils";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const fail = (error: Error) => toast.error(error.message);

function Field({
  label,
  required,
  children,
  wide,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={cn("block space-y-1.5", wide && "sm:col-span-2")}>
      <span className="text-xs font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </span>
      {children}
    </label>
  );
}
/** Form state that resets each time the dialog opens (during render, so nothing typed is lost). */
function useDraft<T>(open: boolean, initial: () => T) {
  const [draft, setDraft] = useState<T>(initial);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(initial());
  }
  return [draft, (patch: Partial<T>) => setDraft((d) => ({ ...d, ...patch }))] as const;
}
/** People picker by id (names can repeat). */
function PersonSelect({
  value,
  onChange,
  allowEmpty = true,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  allowEmpty?: boolean;
}) {
  const people = usePeople().data ?? [];
  return (
    <select
      className={selectClass}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
    >
      {allowEmpty && <option value="">Unassigned</option>}
      {people.map((person) => (
        <option key={person.id} value={person.id}>
          {person.name}
        </option>
      ))}
    </select>
  );
}

export function StateBadge({ state }: { state?: string | undefined }) {
  if (state !== "Closed") return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
      <Archive className="size-3" />
      Closed
    </span>
  );
}

/* ---------- Close and archive confirmations ---------- */
export function CloseDialog({
  open,
  onOpenChange,
  kind,
  name,
  onConfirm,
  warning,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: string;
  name: string;
  onConfirm: (reason: string) => void;
  /** Shown above the reason; never blocks closing. */
  warning?: ReactNode;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) setReason("");
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close {kind}</DialogTitle>
          <DialogDescription>
            “{name}” will be marked as closed. It stays in reports and history, and you can reopen
            it later.
          </DialogDescription>
        </DialogHeader>
        {warning}
        <Field label="Reason for closing" required>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. All objectives delivered and handed over to BAU"
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!reason.trim()}
            onClick={() => {
              onConfirm(reason.trim());
              onOpenChange(false);
            }}
          >
            <Archive />
            Close {kind}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Archiving replaces deletion: the item disappears from every list but is kept for audit. */
export function ArchiveDialog({
  open,
  onOpenChange,
  kind,
  name,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: string;
  name: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive {kind}</DialogTitle>
          <DialogDescription>
            “{name}” will be removed from every list, report and roll-up. It is kept in the database
            for audit, and can be restored in Settings › Data. Close it instead if it should still
            count in reports.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            <Archive />
            Archive {kind}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Close / reopen / archive buttons for any level. */
function LifecycleButtons({
  kind,
  label,
  id,
  name,
  state,
  updatedAt,
  onArchived,
}: {
  kind: Kind;
  label: string;
  id: string;
  name: string;
  state: string;
  updatedAt: string | null;
  onArchived?: () => void;
}) {
  const mutations = useEntityMutations();
  const readOnly = !useOrgWritable();
  const [closing, setClosing] = useState(false),
    [archiving, setArchiving] = useState(false);
  return (
    <>
      {state === "Closed" ? (
        <Button
          size="sm"
          variant="outline"
          disabled={readOnly || mutations.reopen.isPending}
          onClick={() =>
            mutations.reopen.mutate({ kind, id, lastSeen: updatedAt }, { onError: fail })
          }
        >
          <RotateCcw />
          Reopen
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled={readOnly} onClick={() => setClosing(true)}>
          <Archive />
          Close {label}
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => setArchiving(true)}>
        Archive
      </Button>
      <CloseDialog
        open={closing}
        onOpenChange={setClosing}
        kind={label}
        name={name}
        onConfirm={(reason) =>
          mutations.close.mutate({ kind, id, reason, lastSeen: updatedAt }, { onError: fail })
        }
      />
      <ArchiveDialog
        open={archiving}
        onOpenChange={setArchiving}
        kind={label}
        name={name}
        onConfirm={() =>
          mutations.archive.mutate(
            { kind, id, lastSeen: updatedAt },
            {
              onError: fail,
              onSuccess: () => {
                toast.success(`${name} archived`);
                onArchived?.();
              },
            },
          )
        }
      />
    </>
  );
}

/* ---------- Portfolio ---------- */
function PortfolioForm({
  open,
  onOpenChange,
  portfolio,
  workspaces,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  portfolio?: PortfolioSummary | undefined;
  /** Active workspaces the user is PMO in; asked for when there is more than one. */
  workspaces: { id: string; name: string }[];
}) {
  const mutations = useEntityMutations();
  const { select } = useCurrentPortfolio();
  const [chosenWorkspace, setChosenWorkspace] = useState("");
  useEffect(() => {
    if (open) setChosenWorkspace("");
  }, [open]);
  const workspaceId = workspaces.length === 1 ? workspaces[0]!.id : chosenWorkspace;
  const [d, set] = useDraft(open, () => ({
    name: portfolio?.name ?? "",
    description: portfolio?.description ?? "",
    ownerId: portfolio?.ownerId ?? null,
    budget: portfolio?.budget ?? 0,
  }));
  const [error, setError] = useState("");
  const pending = mutations.createPortfolio.isPending || mutations.updatePortfolio.isPending;
  const submit = () => {
    if (!d.name.trim()) {
      setError("A name is required.");
      return;
    }
    if (!portfolio && !workspaceId) {
      setError("Choose the workspace for this portfolio.");
      return;
    }
    const done = {
      onSuccess: () => onOpenChange(false),
      onError: (e: Error) => setError(e.message),
    };
    if (portfolio)
      mutations.updatePortfolio.mutate(
        { id: portfolio.id, input: d, lastSeen: portfolio.updatedAt },
        done,
      );
    else if (workspaceId)
      mutations.createPortfolio.mutate(
        { workspaceId, input: d },
        {
          ...done,
          onSuccess: (written) => {
            select(written.id);
            onOpenChange(false);
          },
        },
      );
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{portfolio ? "Edit portfolio" : "New portfolio"}</DialogTitle>
          <DialogDescription>
            {portfolio
              ? "Update the portfolio details."
              : "Create a portfolio. You will switch to it straight away."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {!portfolio && workspaces.length > 1 && (
            <Field label="Workspace" required wide>
              <select
                value={chosenWorkspace}
                onChange={(e) => setChosenWorkspace(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="">Choose a workspace…</option>
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Name" required wide>
            <Input
              value={d.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="e.g. Digital portfolio 2026/27"
              autoFocus
            />
          </Field>
          <Field label="Owner">
            <PersonSelect value={d.ownerId} onChange={(ownerId) => set({ ownerId })} />
          </Field>
          <Field label={`Budget (${currencySymbol()})`}>
            <Input
              type="number"
              min="0"
              step="1000"
              value={d.budget}
              onChange={(e) => set({ budget: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field label="Description" wide>
            <Textarea
              value={d.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={pending} onClick={submit}>
            <Check />
            {portfolio ? "Save changes" : "Create portfolio"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PortfolioManagerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [editing, setEditing] = useState<PortfolioSummary | undefined>(),
    [formOpen, setFormOpen] = useState(false);
  const { portfolio: current, select } = useCurrentPortfolio();
  const portfolios = usePortfolioNames().data ?? [];
  const programmes = useProgrammesLight().data ?? [];
  const roles = useWorkspaceRoles().data ?? [];
  // Archived workspaces cap every role at viewer, so they never appear here.
  const pmoWorkspaces = (useWorkspaces().data ?? []).filter((workspace) =>
    roles.some((role) => role.workspaceId === workspace.id && atLeast(role.role, "pmo")),
  );
  const canManage = (workspaceId: string) =>
    roles.some((role) => role.workspaceId === workspaceId && atLeast(role.role, "pmo"));
  const writable = useOrgWritable();
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Portfolios</DialogTitle>
            <DialogDescription>
              Switch, add, edit, close or archive portfolios. The Portfolio, Programmes and Projects
              pages show the selected portfolio.
            </DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-border/70 rounded-lg border border-border/70">
            {portfolios.map((p) => {
              const count = programmes.filter((g) => g.portfolioId === p.id).length;
              return (
                <div key={p.id} className="flex flex-wrap items-center gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium">{p.name}</p>
                      <ArchivedWorkspaceBadge workspaceId={p.workspaceId} />
                      <SampleBadge kind="portfolio" id={p.id} />
                      {p.id === current?.id && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          Selected
                        </span>
                      )}
                      <StateBadge state={p.state} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {p.ownerName} · {count} programme{count === 1 ? "" : "s"}
                      {p.closedReason ? ` · Closed: ${p.closedReason}` : ""}
                    </p>
                  </div>
                  {p.id !== current?.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        select(p.id);
                        onOpenChange(false);
                      }}
                    >
                      <FolderOpen />
                      Open
                    </Button>
                  )}
                  {canManage(p.workspaceId) && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing(p);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil />
                        Edit
                      </Button>
                      <LifecycleButtons
                        kind="portfolios"
                        label="portfolio"
                        id={p.id}
                        name={p.name}
                        state={p.state}
                        updatedAt={p.updatedAt}
                      />
                    </>
                  )}
                </div>
              );
            })}
            {!portfolios.length && (
              <p className="p-6 text-center text-sm text-muted-foreground">No portfolios yet.</p>
            )}
          </div>
          <DialogFooter>
            {pmoWorkspaces.length > 0 && (
              <ReadOnlyTip readOnly={!writable}>
                <Button
                  disabled={!writable}
                  onClick={() => {
                    setEditing(undefined);
                    setFormOpen(true);
                  }}
                >
                  <Plus />
                  New portfolio
                </Button>
              </ReadOnlyTip>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PortfolioForm
        open={formOpen}
        onOpenChange={setFormOpen}
        portfolio={editing}
        workspaces={pmoWorkspaces}
      />
    </>
  );
}

/* ---------- Programme ---------- */
export function ProgrammeFormDialog({
  open,
  onOpenChange,
  programme,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  programme?: ProgrammeSummary;
}) {
  const mutations = useEntityMutations();
  const { portfolio } = useCurrentPortfolio();
  const portfolios = (usePortfolioNames().data ?? []).filter(
    (item) => item.state === "Active" || item.id === programme?.portfolioId,
  );
  const [d, set] = useDraft(open, () => ({
    portfolioId: programme?.portfolioId ?? portfolio?.id ?? "",
    name: programme?.name ?? "",
    description: programme?.description ?? "",
    managerId: programme?.managerId ?? null,
    sponsorId: programme?.sponsorId ?? null,
    projectManagerId: programme?.projectManagerId ?? null,
    projectOfficerId: programme?.projectOfficerId ?? null,
    startDate: programme?.startDate ?? null,
    finishDate: programme?.finishDate ?? null,
    budget: programme?.budget ?? 0,
    valueStatement: programme?.valueStatement ?? "",
  }));
  const [error, setError] = useState("");
  // The current portfolio may still be loading when the dialog opens.
  const portfolioId = d.portfolioId || portfolio?.id || portfolios[0]?.id || "";
  const submit = () => {
    const input = { ...d, portfolioId };
    if (!d.name.trim() || !portfolioId) {
      setError("Name and portfolio are required.");
      return;
    }
    if (d.startDate && d.finishDate && d.finishDate < d.startDate) {
      setError("End date must be after the start date.");
      return;
    }
    const done = {
      onSuccess: () => onOpenChange(false),
      onError: (e: Error) => setError(e.message),
    };
    if (programme)
      mutations.updateProgramme.mutate(
        { id: programme.id, input, lastSeen: programme.updatedAt },
        done,
      );
    else mutations.createProgramme.mutate(input, done);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{programme ? "Edit programme" : "New programme"}</DialogTitle>
          <DialogDescription>
            {programme ? "Update the programme details." : "Add a programme to a portfolio."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required wide>
            <Input
              value={d.name}
              onChange={(e) => set({ name: e.target.value })}
              autoFocus
              placeholder="e.g. Research Computing"
            />
          </Field>
          <Field label="Portfolio" required>
            <select
              className={selectClass}
              value={portfolioId}
              onChange={(e) => set({ portfolioId: e.target.value })}
            >
              {!portfolios.length && <option value="">Loading portfolios…</option>}
              {portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Budget (${currencySymbol()})`}>
            <Input
              type="number"
              min="0"
              step="1000"
              value={d.budget}
              onChange={(e) => set({ budget: Number(e.target.value) || 0 })}
            />
          </Field>
          <Field label="Programme manager">
            <PersonSelect value={d.managerId} onChange={(managerId) => set({ managerId })} />
          </Field>
          <Field label="Sponsor">
            <PersonSelect value={d.sponsorId} onChange={(sponsorId) => set({ sponsorId })} />
          </Field>
          <Field label="Assigned project manager">
            <PersonSelect
              value={d.projectManagerId}
              onChange={(projectManagerId) => set({ projectManagerId })}
            />
          </Field>
          <Field label="Assigned project officer">
            <PersonSelect
              value={d.projectOfficerId}
              onChange={(projectOfficerId) => set({ projectOfficerId })}
            />
          </Field>
          <Field label="Start date">
            <Input
              type="date"
              value={d.startDate ?? ""}
              onChange={(e) => set({ startDate: e.target.value || null })}
            />
          </Field>
          <Field label="End date">
            <Input
              type="date"
              value={d.finishDate ?? ""}
              onChange={(e) => set({ finishDate: e.target.value || null })}
            />
          </Field>
          <Field label="Description" wide>
            <Textarea
              value={d.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
          <Field label="Value statement" wide>
            <Textarea
              value={d.valueStatement}
              onChange={(e) => set({ valueStatement: e.target.value })}
            />
          </Field>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              !portfolioId ||
              mutations.createProgramme.isPending ||
              mutations.updateProgramme.isPending
            }
            onClick={submit}
          >
            <Check />
            {programme ? "Save changes" : "Create programme"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Project ---------- */
const states: ProjectStateLabel[] = ["Proposed", "Active", "On Hold", "Closed"];
const priorities: Priority[] = ["Low", "Moderate", "High", "Critical"];
export function ProjectEditDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  project: ProjectSummary & { businessCase?: string | null };
}) {
  const mutations = useEntityMutations();
  const programmes = useProgrammesLight().data ?? [];
  const phases = usePhases().data ?? [];
  // Re-read on settings changes so the organisation's tier labels show (Settings › Lifecycle).
  useSettings();
  const tiers = tierOptions(getTierDefinitions());
  // Changing the tier needs PMO or admin in the project's workspace; the database enforces it.
  const canChangeTier = useCan("pmo", project.workspaceId);
  const fromProject = () => ({
    name: project.name,
    programmeId: project.programmeId,
    phaseId: project.phaseId,
    state: project.state,
    priority: project.priority,
    managerId: project.managerId,
    projectOfficerId: project.projectOfficerId,
    sponsorId: project.sponsorId,
    startDate: project.startDate,
    finishDate: project.finishDate,
    businessCase: project.businessCase ?? "",
  });
  const [d, set] = useDraft(open, () => ({
    ...fromProject(),
    tier: project.tier as ProjectTier,
    tierReason: "",
  }));
  const [error, setError] = useState("");
  const tierChanged = d.tier !== project.tier;
  const saving = mutations.updateProject.isPending || mutations.changeProjectTier.isPending;
  const submit = async () => {
    if (!d.name.trim()) {
      setError("A name is required.");
      return;
    }
    if (d.startDate && d.finishDate && d.finishDate < d.startDate) {
      setError("Finish date must be after the start date.");
      return;
    }
    const reasonError = tierChanged ? tierReasonError(d.tierReason) : null;
    if (reasonError) {
      setError(reasonError);
      return;
    }
    const { tier, tierReason, ...input } = d;
    const otherChanged = JSON.stringify(input) !== JSON.stringify(fromProject());
    setError("");
    try {
      // The other fields first through the shared write helper; then the tier, whose RPC picks
      // up the updated_at that write returned.
      if (otherChanged || !tierChanged)
        await mutations.updateProject.mutateAsync({
          id: project.id,
          input,
          lastSeen: project.updatedAt,
        });
      if (tierChanged)
        await mutations.changeProjectTier.mutateAsync({
          id: project.id,
          tier,
          reason: tierReason,
          lastSeen: project.updatedAt,
        });
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const tierSelect = (
    <select
      className={selectClass}
      value={d.tier}
      disabled={!canChangeTier}
      onChange={(e) => set({ tier: e.target.value as ProjectTier })}
    >
      {tiers.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit project</DialogTitle>
          <DialogDescription>
            Update the core project details. Health is still worked out automatically.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required wide>
            <Input value={d.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Programme">
            <select
              className={selectClass}
              value={d.programmeId ?? ""}
              onChange={(e) => set({ programmeId: e.target.value || null })}
            >
              <option value="">No programme</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Phase">
            <select
              className={selectClass}
              value={d.phaseId ?? ""}
              onChange={(e) => set({ phaseId: e.target.value || null })}
            >
              {phases.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="State">
            <select
              className={selectClass}
              value={d.state}
              onChange={(e) => set({ state: e.target.value as ProjectStateLabel })}
            >
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select
              className={selectClass}
              value={d.priority}
              onChange={(e) => set({ priority: e.target.value as Priority })}
            >
              {priorities.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Project manager">
            <PersonSelect value={d.managerId} onChange={(managerId) => set({ managerId })} />
          </Field>
          <Field label="Project officer">
            <PersonSelect
              value={d.projectOfficerId}
              onChange={(projectOfficerId) => set({ projectOfficerId })}
            />
          </Field>
          <Field label="Sponsor">
            <PersonSelect value={d.sponsorId} onChange={(sponsorId) => set({ sponsorId })} />
          </Field>
          <Field label="Tier">
            {canChangeTier ? (
              tierSelect
            ) : (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0} className="block" data-tier-locked="">
                      {tierSelect}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">{TIER_LOCKED_TIP}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            {tiers.find((item) => item.value === d.tier)?.guideline && (
              <span className="block text-xs text-muted-foreground">
                {tiers.find((item) => item.value === d.tier)?.guideline}
              </span>
            )}
          </Field>
          {tierChanged && (
            <Field label="Reason for the tier change" required wide>
              <Textarea
                rows={2}
                maxLength={500}
                placeholder="Recorded in the project's history and the audit log"
                value={d.tierReason}
                onChange={(e) => set({ tierReason: e.target.value })}
              />
            </Field>
          )}
          <Field label="Start date">
            <Input
              type="date"
              value={d.startDate ?? ""}
              onChange={(e) => set({ startDate: e.target.value || null })}
            />
          </Field>
          <Field label="Finish date">
            <Input
              type="date"
              value={d.finishDate ?? ""}
              onChange={(e) => set({ finishDate: e.target.value || null })}
            />
          </Field>
          <Field label="Budget and forecast" wide>
            <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              Budget {formatCurrency(project.budget)}
              {project.hasBaseline ? "" : " (no baseline yet)"} · Estimate at completion{" "}
              {formatCurrency(project.forecast)}. These come from the project&apos;s financials:
              baselines change through an approved change request or the PMO.
            </p>
          </Field>
          <Field label="Business case summary" wide>
            <Textarea
              value={d.businessCase}
              onChange={(e) => set({ businessCase: e.target.value })}
            />
          </Field>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={saving} onClick={() => void submit()}>
            <Check />
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Ready-made header buttons ---------- */
export function ManagePortfoliosButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <FolderOpen />
        Portfolios
      </Button>
      <PortfolioManagerDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
export function NewProgrammeButton() {
  const [open, setOpen] = useState(false);
  const { portfolio } = useCurrentPortfolio();
  const allowed = useCan("manager", portfolio?.workspaceId);
  const writable = useOrgWritable();
  if (!allowed) return null;
  return (
    <>
      <ReadOnlyTip readOnly={!writable}>
        <Button disabled={!writable} onClick={() => setOpen(true)}>
          <Plus />
          New programme
        </Button>
      </ReadOnlyTip>
      <ProgrammeFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
export function ProgrammeActions({
  programme,
  onArchived,
}: {
  programme: ProgrammeSummary;
  onArchived?: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const allowed = useCan("manager", programme.workspaceId);
  const writable = useOrgWritable();
  if (!allowed) return <StateBadge state={programme.state} />;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StateBadge state={programme.state} />
      <Button size="sm" variant="outline" disabled={!writable} onClick={() => setEdit(true)}>
        <Pencil />
        Edit
      </Button>
      <LifecycleButtons
        kind="programmes"
        label="programme"
        id={programme.id}
        name={programme.name}
        state={programme.state}
        updatedAt={programme.updatedAt}
        {...(onArchived ? { onArchived } : {})}
      />
      <ProgrammeFormDialog open={edit} onOpenChange={setEdit} programme={programme} />
    </div>
  );
}
/** Warns (without blocking) when open benefits on the project have no BAU handover yet. */
function HandoverWarning({ projectId }: { projectId: string }) {
  const benefits = useBenefits();
  if (!benefits.data) return null;
  const pending = getHandoverCandidates(benefits.data, projectId).filter((b) => !b.handover);
  if (!pending.length) return null;
  return (
    <p className="flex items-start gap-2 rounded-md border border-health-warn/40 bg-health-warn/10 p-3 text-sm">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-health-warn-foreground" />
      <span>
        <span className="font-medium">Benefits handover not complete.</span> {pending.length}{" "}
        benefit{pending.length === 1 ? " has" : "s have"} no BAU owner confirmed yet. You can still
        close the project; finish the handover from the ⋯ menu.
      </span>
    </p>
  );
}

/** Edit button for the project header; managers and above only (RLS is the real check). */
export function ProjectEditAction({
  project,
  className,
}: {
  project: ProjectSummary & { businessCase?: string | null };
  className?: string;
}) {
  const [edit, setEdit] = useState(false);
  const allowed = useCan("manager", project.workspaceId);
  const writable = useOrgWritable();
  if (!allowed) return null;
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className={className}
        disabled={!writable}
        onClick={() => setEdit(true)}
      >
        <Pencil />
        Edit
      </Button>
      <ProjectEditDialog open={edit} onOpenChange={setEdit} project={project} />
    </>
  );
}

/**
 * The project header's ⋯ menu: benefits handover, archive, and close (or reopen). Close and archive
 * need manager in the workspace; the handover needs edit rights on the project.
 */
export function ProjectMoreMenu({
  project,
  canHandover,
  onHandover,
  onArchived,
  className,
}: {
  project: ProjectSummary;
  canHandover: boolean;
  onHandover: () => void;
  onArchived?: () => void;
  className?: string;
}) {
  const mutations = useEntityMutations();
  const allowed = useCan("manager", project.workspaceId);
  const writable = useOrgWritable();
  const [closing, setClosing] = useState(false),
    [archiving, setArchiving] = useState(false);
  if (!allowed && !canHandover) return null;
  const lastSeen = project.updatedAt;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={!writable}>
          <Button size="sm" variant="outline" className={className} aria-label="More actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {canHandover && (
            <DropdownMenuItem onSelect={onHandover}>
              <PackageCheck />
              Benefits handover
            </DropdownMenuItem>
          )}
          {allowed && (
            <>
              {canHandover && <DropdownMenuSeparator />}
              <DropdownMenuItem onSelect={() => setArchiving(true)}>
                <Archive />
                Archive project
              </DropdownMenuItem>
              {project.state === "Closed" ? (
                <DropdownMenuItem
                  disabled={mutations.reopen.isPending}
                  onSelect={() =>
                    mutations.reopen.mutate(
                      { kind: "projects", id: project.id, lastSeen },
                      { onError: fail },
                    )
                  }
                >
                  <RotateCcw />
                  Reopen project
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setClosing(true)}
                >
                  <CircleSlash />
                  Close project
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <CloseDialog
        open={closing}
        onOpenChange={setClosing}
        kind="project"
        name={project.name}
        warning={closing ? <HandoverWarning projectId={project.id} /> : null}
        onConfirm={(reason) =>
          mutations.close.mutate(
            { kind: "projects", id: project.id, reason, lastSeen },
            { onError: fail },
          )
        }
      />
      <ArchiveDialog
        open={archiving}
        onOpenChange={setArchiving}
        kind="project"
        name={project.name}
        onConfirm={() =>
          mutations.archive.mutate(
            { kind: "projects", id: project.id, lastSeen },
            {
              onError: fail,
              onSuccess: () => {
                toast.success(`${project.name} archived`);
                onArchived?.();
              },
            },
          )
        }
      />
    </>
  );
}
