// GL-31: Share on the project page, and the "Shared with you" chip for people who see the project
// through a share. Sharing stays inside the organisation; the database decides who may share and
// what a share opens (src/services/project-sharing.ts).
import { useState } from "react";
import { Share2, Trash2, User, Users } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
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
import { useOrgWritable } from "@/hooks/use-org-access";
import {
  useProjectSharing,
  useSharingMutations,
  useShareTargets,
} from "@/hooks/use-project-sharing";
import { useFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  accessLabel,
  type ProjectShare,
  type ProjectSharing,
  type ShareAccess,
} from "@/services/project-sharing";
import { errorMessage } from "@/services/service-error";

const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

interface ProjectRef {
  id: string;
  name: string;
}

/** Header button: "Share" for people who can share, "Shared · N" for other members when shared. */
export function ProjectShareButton({
  project,
  className,
}: {
  project: ProjectRef;
  className?: string;
}) {
  const sharing = useProjectSharing(project.id).data;
  const writable = useOrgWritable();
  const [open, setOpen] = useState(false);
  if (!sharing || sharing.access !== "member") return null;
  const count = sharing.shares.length;
  if (!sharing.canShare && count === 0) return null;
  return (
    <>
      <ReadOnlyTip readOnly={sharing.canShare && !writable}>
        <Button
          size="sm"
          variant="outline"
          className={className}
          disabled={sharing.canShare && !writable}
          onClick={() => setOpen(true)}
        >
          <Share2 />
          {sharing.canShare ? "Share" : "Shared"}
          {count > 0 && (
            <span className="rounded-full bg-pmo-line px-1.5 text-[11px] font-semibold">
              {count}
            </span>
          )}
        </Button>
      </ReadOnlyTip>
      {open && <ShareDialog project={project} sharing={sharing} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Title-row chip for someone who sees the project through a share. */
export function SharedWithYouBadge({ project }: { project: ProjectRef }) {
  const sharing = useProjectSharing(project.id).data;
  const [open, setOpen] = useState(false);
  if (!sharing || sharing.access === "member") return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-pmo-accent/50 bg-pmo-accent/10 px-2.5 py-0.5 text-xs font-medium text-pmo-text hover:bg-pmo-accent/20"
      >
        <Share2 className="size-3" />
        Shared with you · {accessLabel(sharing.access)}
      </button>
      {open && (
        <SharedWithYouDialog project={project} sharing={sharing} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function SharedWithYouDialog({
  project,
  sharing,
  onClose,
}: {
  project: ProjectRef;
  sharing: ProjectSharing;
  onClose: () => void;
}) {
  const mutations = useSharingMutations(project.id);
  const navigate = useNavigate();
  const leave = () =>
    sharing.myShareId &&
    mutations.revoke.mutate(sharing.myShareId, {
      onSuccess: () => {
        toast.success(`You no longer see ${project.name}.`);
        void navigate({ to: "/portfolio/projects" });
      },
    });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Shared with you</DialogTitle>
          <DialogDescription>
            {project.name} belongs to {sharing.homeWorkspaceName}.{" "}
            {sharing.access === "contribute"
              ? "You can update its tasks, milestones, RAID, status reports and financials. Its details, deleting and sharing stay with that workspace."
              : "You can see everything on it, but not change it."}{" "}
            Its business case and benefits stay with {sharing.homeWorkspaceName}.
          </DialogDescription>
        </DialogHeader>
        {mutations.revoke.error && <ErrorText error={mutations.revoke.error} />}
        <DialogFooter>
          {sharing.myShareId && (
            <Button variant="outline" disabled={mutations.revoke.isPending} onClick={leave}>
              Stop seeing this project
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ErrorText({ error }: { error: unknown }) {
  return (
    <p role="alert" className="rounded-md border border-health-bad/40 bg-health-bad/10 p-3 text-sm">
      {errorMessage(error)}
    </p>
  );
}

function ShareDialog({
  project,
  sharing,
  onClose,
}: {
  project: ProjectRef;
  sharing: ProjectSharing;
  onClose: () => void;
}) {
  const format = useFormat();
  const mutations = useSharingMutations(project.id);
  const targets = useShareTargets(project.id, sharing.canShare);
  const [kind, setKind] = useState<"person" | "workspace">("person");
  const [targetId, setTargetId] = useState("");
  const [access, setAccess] = useState<ShareAccess>("view");
  const shared = new Set(sharing.shares.map((share) => share.profileId ?? share.workspaceId ?? ""));
  const people = (targets.data?.people ?? []).filter((person) => !shared.has(person.profileId));
  const workspaces = (targets.data?.workspaces ?? []).filter((ws) => !shared.has(ws.id));
  const person = kind === "person" ? people.find((item) => item.profileId === targetId) : undefined;
  const contributeBlocked = kind === "person" && !!person && !person.paidRole;
  const error = mutations.share.error ?? mutations.setAccess.error ?? mutations.revoke.error;

  const submit = () =>
    mutations.share.mutate(
      kind === "person"
        ? { profileId: targetId, access: contributeBlocked ? "view" : access }
        : { workspaceId: targetId, access },
      {
        onSuccess: () => {
          toast.success("Shared.");
          setTargetId("");
        },
      },
    );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Share {project.name}</DialogTitle>
          <DialogDescription>
            With people or another workspace in your organisation. <strong>View</strong>: they see
            everything on the project. <strong>Contribute</strong>: they can also update tasks,
            milestones, RAID, status reports and financials, but not the project's details, and they
            can't delete or share it. The business case and benefits stay with{" "}
            {sharing.homeWorkspaceName}.
          </DialogDescription>
        </DialogHeader>

        {sharing.canShare && (
          <form
            className="space-y-3 rounded-md border p-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (targetId) submit();
            }}
          >
            <div role="group" aria-label="Share with" className="flex gap-1.5">
              {(["person", "workspace"] as const).map((value) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={kind === value ? "default" : "outline"}
                  aria-pressed={kind === value}
                  onClick={() => {
                    setKind(value);
                    setTargetId("");
                  }}
                >
                  {value === "person" ? <User /> : <Users />}
                  {value === "person" ? "A person" : "A workspace"}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{kind === "person" ? "Person" : "Workspace"}</span>
                <select
                  className={cn(selectClass, "mt-1.5 w-full")}
                  value={targetId}
                  onChange={(event) => setTargetId(event.target.value)}
                  disabled={targets.isLoading}
                >
                  <option value="">
                    {targets.isLoading
                      ? "Loading…"
                      : `Choose a ${kind === "person" ? "person" : "workspace"}`}
                  </option>
                  {kind === "person"
                    ? people.map((item) => (
                        <option
                          key={item.profileId}
                          value={item.profileId}
                          disabled={item.hasAccess}
                        >
                          {item.name}
                          {item.jobTitle ? ` · ${item.jobTitle}` : ""}
                          {item.hasAccess ? " (already has access)" : ""}
                        </option>
                      ))
                    : workspaces.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="font-medium">Access</span>
                <select
                  className={cn(selectClass, "mt-1.5 block")}
                  value={contributeBlocked ? "view" : access}
                  onChange={(event) => setAccess(event.target.value as ShareAccess)}
                >
                  <option value="view">View</option>
                  <option value="contribute" disabled={contributeBlocked}>
                    Contribute
                  </option>
                </select>
              </label>
              <Button type="submit" disabled={!targetId || mutations.share.isPending}>
                Share
              </Button>
            </div>
            {contributeBlocked && (
              <p className="text-xs text-muted-foreground">
                {person?.name} is a viewer, so they can only view. Give them a paid role in Settings
                › Members to let them contribute.
              </p>
            )}
            {kind === "workspace" && (
              <p className="text-xs text-muted-foreground">
                Everyone in the workspace gets access, including people who join it later. With
                Contribute, the workspace's viewers still only view.
              </p>
            )}
          </form>
        )}

        {error && <ErrorText error={error} />}

        <div>
          <h3 className="mb-2 text-sm font-semibold">
            {sharing.shares.length ? "Shared with" : "Not shared yet"}
          </h3>
          {sharing.shares.length > 0 && (
            <ul className="divide-y rounded-md border text-sm">
              {sharing.shares.map((share) => (
                <ShareRow
                  key={share.id}
                  share={share}
                  canShare={sharing.canShare}
                  sharedOn={format.date(share.sharedAt.slice(0, 10))}
                  pending={mutations.setAccess.isPending || mutations.revoke.isPending}
                  onAccess={(next) =>
                    mutations.setAccess.mutate({ shareId: share.id, access: next })
                  }
                  onRemove={() => mutations.revoke.mutate(share.id)}
                />
              ))}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShareRow({
  share,
  canShare,
  sharedOn,
  pending,
  onAccess,
  onRemove,
}: {
  share: ProjectShare;
  canShare: boolean;
  sharedOn: string;
  pending: boolean;
  onAccess: (access: ShareAccess) => void;
  onRemove: () => void;
}) {
  const Icon = share.kind === "person" ? User : Users;
  return (
    <li className="flex flex-wrap items-center gap-3 p-2.5">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {share.name}
          {share.kind === "workspace" && (
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">workspace</span>
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          Shared by {share.sharedBy} on {sharedOn}
        </p>
      </div>
      {canShare ? (
        <>
          <select
            aria-label={`Access for ${share.name}`}
            className={selectClass}
            value={share.access}
            disabled={pending}
            onChange={(event) => onAccess(event.target.value as ShareAccess)}
          >
            <option value="view">View</option>
            <option value="contribute" disabled={share.paidRole === false}>
              Contribute
            </option>
          </select>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Stop sharing with ${share.name}`}
            disabled={pending}
            onClick={onRemove}
          >
            <Trash2 className="size-4" />
          </Button>
        </>
      ) : (
        <span className="text-xs text-muted-foreground">{accessLabel(share.access)}</span>
      )}
    </li>
  );
}
