// Planner import (one-way) screens: connecting a Microsoft account, picking a Planner Basic plan,
// and a project's link (status, Sync now, Unlink). Shown only with VITE_PLANNER_IMPORT on.
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { planIdFromLink } from "@/lib/planner-link";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useOrganisation } from "@/components/auth/organisation-provider";
import { useOrgWritable } from "@/hooks/use-org-access";
import {
  useMyPlannerPlans,
  usePlannerAccount,
  usePlannerLinks,
  useImportPlan,
  usePlannerMutations,
  usePlannerSettings,
  useProjectPlannerLink,
} from "@/hooks/use-planner-import";
import { useFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  PLANNER_RETURN_KEY,
  linkStatusText,
  startPlannerConnect,
  syncSummary,
  unlinkedPlans,
  PLANNER_IMPORT_MODES,
  type PlannerImportMode,
  type PlannerLink,
} from "@/services/planner-import";

const PLANNER_URL = "https://planner.cloud.microsoft";

/** Sends the browser to Microsoft; the callback route brings the person back to `returnTo`. */
export function ConnectMicrosoftButton({
  returnTo,
  label = "Connect Microsoft account",
  variant = "default",
}: {
  returnTo?: string | undefined;
  label?: string;
  variant?: "default" | "outline";
}) {
  const [busy, setBusy] = useState(false);
  const connect = async () => {
    setBusy(true);
    try {
      const here = returnTo ?? `${window.location.pathname}${window.location.search}`;
      try {
        window.sessionStorage.setItem(PLANNER_RETURN_KEY, here);
      } catch {
        // Storage blocked: the callback falls back to Settings.
      }
      window.location.assign(await startPlannerConnect(window.location.origin));
    } catch (error) {
      setBusy(false);
      toast.error(error instanceof Error ? error.message : "Couldn't start the Microsoft sign-in.");
    }
  };
  return (
    <Button type="button" variant={variant} onClick={() => void connect()} disabled={busy}>
      {busy && <LoaderCircle className="animate-spin" />}
      {label}
    </Button>
  );
}

/** Settings › Integrations: the person's own Microsoft account for Planner. */
export function PlannerAccountPanel() {
  const account = usePlannerAccount();
  const mutations = usePlannerMutations();
  const format = useFormat();
  const [confirm, setConfirm] = useState(false);
  if (account.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const data = account.data;
  if (!data?.connected)
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Connect your work Microsoft account to choose Planner plans to bring into ORMO PMO. ORMO
          reads plans you can see and the names and email addresses of the people assigned. It never
          changes anything in Planner, and doesn't read email, files or chats.
        </p>
        <ConnectMicrosoftButton returnTo="/settings/integrations" />
      </div>
    );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <CheckCircle2 className="size-4 text-health-good" aria-hidden />
        <span>
          Connected as{" "}
          <strong>{data.username ?? data.displayName ?? "your Microsoft account"}</strong>
          {data.connectedAt && ` since ${format.date(data.connectedAt)}`}
        </span>
      </div>
      {data.lastError && (
        <p className="flex items-start gap-2 rounded-md border border-health-warn/40 bg-health-warn/10 px-3 py-2 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {data.lastError}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {data.lastError && (
          <ConnectMicrosoftButton returnTo="/settings/integrations" label="Reconnect" />
        )}
        <Button type="button" variant="outline" onClick={() => setConfirm(true)}>
          Disconnect
        </Button>
      </div>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect your Microsoft account?</AlertDialogTitle>
            <AlertDialogDescription>
              Plans you linked stop syncing until someone who can edit each project chooses "Use my
              Microsoft account". Tasks already in ORMO stay as they are.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                mutations.disconnect.mutate(undefined, {
                  onSuccess: () => toast.success("Microsoft account disconnected"),
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * Settings › Integrations (admins edit): add Planner assignees who aren't in People as people
 * without an ORMO login, so tasks keep their assignees. On by default.
 */
export function PlannerPeopleSetting({ canEdit }: { canEdit: boolean }) {
  const settings = usePlannerSettings();
  const mutations = usePlannerMutations();
  const writable = useOrgWritable();
  const on = settings.data?.createPeople ?? true;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1 text-sm">
        <label htmlFor="planner-create-people" className="font-medium">
          Add Planner assignees to People
        </label>
        <p className="text-muted-foreground">
          When a task is assigned in Planner to someone who isn't in ORMO, add them to Resources ›
          People with their Microsoft name and email, without an ORMO login, so the task keeps its
          assignee. If they join ORMO later with that email, the record becomes theirs. Off: those
          assignments are left off the task.
        </p>
      </div>
      <Switch
        id="planner-create-people"
        checked={on}
        disabled={
          !canEdit || !writable || settings.isLoading || mutations.setCreatePeople.isPending
        }
        onCheckedChange={(value) =>
          mutations.setCreatePeople.mutate(value, {
            onSuccess: () =>
              toast.success(
                value
                  ? "Planner assignees will be added to People"
                  : "Planner assignees won't be added",
              ),
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </div>
  );
}

/** Settings › Integrations: every plan linked in the organisation. */
export function PlannerLinksList({
  projects,
}: {
  projects: { id: string; code: string; name: string }[];
}) {
  const links = usePlannerLinks();
  const format = useFormat();
  if (links.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!links.data?.length)
    return (
      <p className="text-sm text-muted-foreground">
        No plans linked yet. Choose Microsoft Planner when you create a project, or open a project's
        Plan › Tasks and import a plan.
      </p>
    );
  const byId = new Map(projects.map((p) => [p.id, p]));
  return (
    <ul className="divide-y rounded-md border">
      {links.data.map((link) => {
        const project = byId.get(link.projectId);
        return (
          <li key={link.projectId} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {project ? `${project.code} · ${project.name}` : "A project you can't see"}
              </p>
              <p className="text-xs text-muted-foreground">
                Plan: {link.planTitle || link.planId} · {link.taskCount} tasks ·{" "}
                {link.lastSyncedAt
                  ? `last synced ${format.date(link.lastSyncedAt)}`
                  : "not synced yet"}
              </p>
            </div>
            <LinkBadge link={link} />
          </li>
        );
      })}
    </ul>
  );
}

function LinkBadge({ link }: { link: Pick<PlannerLink, "status"> }) {
  if (link.status === "active") return <Badge variant="outline">Syncing</Badge>;
  return (
    <Badge variant="outline" className="border-health-warn/50 text-foreground">
      {link.status === "needs_connection" ? "Needs a connected account" : "Sync failing"}
    </Badge>
  );
}

/**
 * Choose one of the person's Planner Basic plans that no project in the organisation uses yet.
 * Asks them to connect Microsoft first when they haven't.
 */
export function PlannerPlanPicker({
  value,
  onChange,
  returnTo,
}: {
  value: string | null;
  onChange: (planId: string | null, title: string) => void;
  returnTo?: string | undefined;
}) {
  const account = usePlannerAccount();
  const connected = Boolean(account.data?.connected);
  const plans = useMyPlannerPlans(connected);
  const links = usePlannerLinks(connected);
  if (account.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!connected)
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Connect your work Microsoft account to see your Planner plans. You'll come back here
          afterwards.
        </p>
        <ConnectMicrosoftButton returnTo={returnTo} />
      </div>
    );
  if (plans.isLoading || links.isLoading)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" /> Loading your Planner plans…
      </p>
    );
  if (plans.error)
    return (
      <div className="space-y-2">
        <p className="text-sm text-destructive">{plans.error.message}</p>
        <ConnectMicrosoftButton returnTo={returnTo} label="Reconnect Microsoft" variant="outline" />
      </div>
    );
  const available = unlinkedPlans(plans.data ?? [], links.data ?? []);
  const pasted = value && !available.some((plan) => plan.id === value) ? value : null;
  if (!available.length)
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {plans.data?.length
            ? "Every plan Microsoft lists for you is already linked to a project."
            : "Microsoft doesn't list any Planner Basic plans for you. Planner Premium plans can't be imported yet."}
        </p>
        <PastePlanLink
          selected={pasted}
          linkedIds={(links.data ?? []).map((link) => link.planId)}
          onChange={onChange}
        />
      </div>
    );
  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="Planner plans"
        className="max-h-72 space-y-1.5 overflow-y-auto"
      >
        {available.map((plan) => (
          <button
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={value === plan.id}
            onClick={() => onChange(plan.id, plan.title)}
            className={cn(
              "flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-accent/30",
              value === plan.id && "border-primary bg-primary/5",
            )}
          >
            <span className="font-medium">{plan.title}</span>
            {value === plan.id && <CheckCircle2 className="size-4 text-primary" aria-hidden />}
          </button>
        ))}
      </div>
      <PastePlanLink
        selected={pasted}
        linkedIds={(links.data ?? []).map((link) => link.planId)}
        onChange={onChange}
      />
    </div>
  );
}

/**
 * For a plan Microsoft's list doesn't show (some personal plans, brand-new ones): paste its link.
 * The id is read in the browser; planner-sync checks access when the plan is imported.
 */
function PastePlanLink({
  selected,
  linkedIds,
  onChange,
}: {
  selected: string | null;
  linkedIds: string[];
  onChange: (planId: string | null, title: string) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const use = () => {
    const id = planIdFromLink(text);
    if (!id)
      return setError(
        "That doesn't look like a Planner plan link. Copy the address while the plan is open.",
      );
    if (linkedIds.includes(id)) return setError("That plan is already linked to a project.");
    setError(null);
    onChange(id, "Plan from your link");
  };
  return (
    <div className="space-y-1.5 border-t pt-3">
      <label htmlFor="planner-plan-link" className="text-sm font-medium">
        Plan not listed?
      </label>
      <p className="text-xs text-muted-foreground">
        Open the plan in Planner, copy the address from your browser and paste it here.
      </p>
      <div className="flex gap-2">
        <Input
          id="planner-plan-link"
          value={text}
          placeholder="https://planner.cloud.microsoft/…"
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              use();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={use} disabled={!text.trim()}>
          Use this plan
        </Button>
      </div>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : selected ? (
        <p className="flex items-center gap-1.5 text-xs text-primary">
          <CheckCircle2 className="size-3.5" aria-hidden /> Plan from your link selected. ORMO
          checks you can open it when you import.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Plan › Tasks: the project's Planner link. Linked: where the tasks come from, the last sync, and
 * Sync now / Use my account / Unlink for people who can edit the project. Not linked: an Import
 * from Planner button for them.
 */
export function PlannerLinkPanel({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const link = useProjectPlannerLink(projectId);
  const account = usePlannerAccount(canEdit);
  const mutations = usePlannerMutations();
  const writable = useOrgWritable();
  const format = useFormat();
  const { profile } = useOrganisation();
  const importPlan = useImportPlan();
  const [picking, setPicking] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [mode, setMode] = useState<PlannerImportMode>("sync");
  if (link.isLoading) return null;
  const data = link.data;
  const manage = canEdit && writable;

  if (!data) {
    if (!manage) return null;
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed px-3 py-2 text-sm">
          <span className="text-muted-foreground">
            Does this project's work live in Microsoft Planner? Bring the plan's tasks in and keep
            them up to date.
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => setPicking(true)}>
            Import from Planner
          </Button>
        </div>
        <Dialog open={picking} onOpenChange={setPicking}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import tasks from Planner</DialogTitle>
              <DialogDescription>
                The plan's buckets, tasks, dates, progress and assignees come into this project.
                Tasks already in this project stay as they are.
              </DialogDescription>
            </DialogHeader>
            <PlannerPlanPicker value={planId} onChange={(id) => setPlanId(id)} />
            <PlannerImportModeChoice value={mode} onChange={setMode} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPicking(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!planId || mutations.link.isPending}
                onClick={() =>
                  planId && importPlan(projectId, planId, { mode, onDone: () => setPicking(false) })
                }
              >
                {mutations.link.isPending && <LoaderCircle className="animate-spin" />}
                Import plan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  const mine = data.syncAsProfileId === profile.id;
  const canTakeOver =
    manage && Boolean(account.data?.connected) && (!mine || data.status === "needs_connection");
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm",
        data.status === "active" ? "bg-accent/30" : "border-health-warn/50 bg-health-warn/10",
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">
          {data.status === "active" ? (
            <>
              Synced from the Planner plan <q>{data.planTitle || "Untitled plan"}</q>: tasks are
              read-only here
            </>
          ) : (
            linkStatusText(data)
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {data.lastSyncedAt
            ? `Last synced ${format.date(data.lastSyncedAt)} ${new Date(data.lastSyncedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
            : "Not synced yet"}
          {" · "}Change tasks in Planner; ORMO picks changes up every 15 minutes. RAIDD, milestones,
          reports and everything else in ORMO work as usual. To edit tasks here, stop syncing and
          manage them in ORMO.
          {data.unmatchedAssignees > 0 &&
            ` ${data.unmatchedAssignees} assignment${data.unmatchedAssignees === 1 ? "" : "s"} couldn't be matched to a person.`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={PLANNER_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
        >
          <ExternalLink className="size-3.5" />
          Open Planner
        </a>
        {manage && data.status !== "needs_connection" && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={mutations.sync.isPending}
            onClick={() =>
              mutations.sync.mutate(projectId, {
                onSuccess: (r) =>
                  r.ok
                    ? toast.success(syncSummary(r.result))
                    : toast.error(r.error ?? "Sync failed"),
                onError: (e) => toast.error(e.message),
              })
            }
          >
            <RefreshCw className={cn(mutations.sync.isPending && "animate-spin")} />
            Sync now
          </Button>
        )}
        {canTakeOver && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              mutations.takeOver.mutate(projectId, {
                onSuccess: () => toast.success("This plan now syncs with your Microsoft account"),
                onError: (e) => toast.error(e.message),
              })
            }
          >
            Use my Microsoft account
          </Button>
        )}
        {manage && !account.data?.connected && data.status === "needs_connection" && (
          <ConnectMicrosoftButton label="Connect Microsoft" variant="outline" />
        )}
        {manage && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmUnlink(true)}>
            <Unlink />
            Stop syncing and manage in ORMO
          </Button>
        )}
      </div>
      <AlertDialog open={confirmUnlink} onOpenChange={setConfirmUnlink}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop syncing and manage in ORMO?</AlertDialogTitle>
            <AlertDialogDescription>
              The tasks stay in this project as ordinary ORMO tasks you can edit here. Later changes
              in Planner won't come through, and nothing you change here goes to Planner. The plan
              in Planner isn't touched. To sync again later you'd import the plan afresh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                mutations.unlink.mutate(projectId, {
                  onSuccess: () =>
                    toast.success("Stopped syncing. These tasks are now managed in ORMO."),
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Stop syncing
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * How an imported plan is kept (docs/design/planner-sync-modes.md). Two-way modes are listed but
 * not yet available.
 */
export function PlannerImportModeChoice({
  value,
  onChange,
}: {
  value: PlannerImportMode;
  onChange: (mode: PlannerImportMode) => void;
}) {
  return (
    <fieldset className="space-y-2 border-t pt-3">
      <legend className="pb-1 text-sm font-medium">After importing</legend>
      {PLANNER_IMPORT_MODES.map((option) => {
        const active = option.available && value === option.value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex items-start gap-3 rounded-md border p-3 text-sm",
              option.available
                ? "cursor-pointer hover:bg-accent/30"
                : "cursor-not-allowed opacity-60",
              active && "border-primary bg-primary/5",
            )}
          >
            <input
              type="radio"
              name="planner-import-mode"
              className="mt-1"
              value={option.value}
              checked={active}
              disabled={!option.available}
              onChange={() => onChange(option.value as PlannerImportMode)}
            />
            <span className="space-y-0.5">
              <span className="block font-medium">{option.title}</span>
              <span className="block text-xs text-muted-foreground">{option.description}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
