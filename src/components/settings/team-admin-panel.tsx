// GL-32: what a workspace's admin (its "team admin") can do on Settings › Workspaces when the
// organisation lets team admins add people: invite people to the workspace, see and manage the
// invitations they sent, and approve or decline requests to join it. Organisation admins do the
// same on Settings › Members & invitations. The database enforces every limit (their own
// workspaces only, roles up to manager, the organisation's seats).
import { useState } from "react";
import { Check, Mail, RotateCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMemberMutations, useTeamInvites, useTeamJoinRequests } from "@/hooks/use-members";
import {
  INVITE_STATE_LABELS,
  inviteState,
  roleLabel,
  TEAM_ADMIN_ROLES,
  type JoinRequest,
} from "@/services/members";
import { errorMessage } from "@/services/service-error";
import type { AppRole } from "@/services/auth";
import type { Workspace } from "@/services/workspaces";
import { InviteDialog } from "./members-settings";
import { NhsRequestNote } from "./nhs-request-note";

export function TeamAdminPanel({ workspace }: { workspace: Workspace }) {
  const [inviting, setInviting] = useState(false);
  const requests = useTeamJoinRequests(true);
  const invites = useTeamInvites(true);
  const mine = (requests.data ?? []).filter((request) => request.workspaceId === workspace.id);
  const sent = (invites.data ?? []).filter((invite) => invite.workspaceIds.includes(workspace.id));
  const mutations = useMemberMutations();
  const onError = (error: unknown) => toast.error(errorMessage(error));
  return (
    <div className="mt-6 space-y-5 border-t pt-5" data-testid="team-admin-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Bring new people into {workspace.name}</p>
          <p className="text-xs text-muted-foreground">
            As this workspace's admin you can invite people by email and approve requests to join
            it, as viewer, contributor or manager.
          </p>
        </div>
        <Button onClick={() => setInviting(true)}>
          <Mail />
          Invite by email
        </Button>
      </div>

      {mine.length > 0 && (
        <div>
          <p className="text-sm font-medium">Requests to join {workspace.name}</p>
          <ul className="mt-2 divide-y rounded-md border">
            {mine.map((request) => (
              <TeamRequestRow key={request.id} request={request} workspace={workspace} />
            ))}
          </ul>
        </div>
      )}

      {sent.length > 0 && (
        <div>
          <p className="text-sm font-medium">Invitations you've sent</p>
          <ul className="mt-2 divide-y rounded-md border">
            {sent.map((invite) => (
              <li
                key={invite.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 text-sm"
              >
                <span className="min-w-0 break-all">
                  {invite.email}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {roleLabel(invite.role)} · {INVITE_STATE_LABELS[inviteState(invite)]}
                  </span>
                </span>
                <span className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={mutations.resend.isPending}
                    onClick={() =>
                      mutations.resend.mutate(invite.id, {
                        onSuccess: () => toast.success(`Invitation to ${invite.email} sent again.`),
                        onError,
                      })
                    }
                  >
                    <RotateCw />
                    Resend
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={mutations.revoke.isPending}
                    onClick={() =>
                      mutations.revoke.mutate(invite.id, {
                        onSuccess: () => toast.success(`Invitation to ${invite.email} revoked.`),
                        onError,
                      })
                    }
                  >
                    <X />
                    Revoke
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {inviting && (
        <InviteDialog
          teamWorkspace={{ id: workspace.id, name: workspace.name }}
          onClose={() => setInviting(false)}
        />
      )}
    </div>
  );
}

function TeamRequestRow({ request, workspace }: { request: JoinRequest; workspace: Workspace }) {
  const mutations = useMemberMutations();
  const [role, setRole] = useState<AppRole>("viewer");
  const decide = (approve: boolean) =>
    mutations.decide.mutate(
      {
        requestId: request.id,
        decision: approve
          ? { approve: true, role, workspaceIds: [workspace.id] }
          : { approve: false },
      },
      {
        onSuccess: () =>
          toast.success(
            approve
              ? `${request.name} joined ${workspace.name} as ${roleLabel(role).toLowerCase()}.`
              : `Request from ${request.email} declined.`,
          ),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{request.name}</p>
        <p className="break-all text-xs text-muted-foreground">{request.email}</p>
        {request.viaNhsDirectory && <NhsRequestNote />}
        {request.message && <p className="mt-1 text-sm">“{request.message}”</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Role for ${request.name}`}
          value={role}
          onChange={(event) => setRole(event.target.value as AppRole)}
          className="h-8 rounded-md border border-input bg-background px-2 text-sm"
        >
          {TEAM_ADMIN_ROLES.map((item) => (
            <option key={item} value={item}>
              {roleLabel(item)}
            </option>
          ))}
        </select>
        <Button size="sm" disabled={mutations.decide.isPending} onClick={() => decide(true)}>
          <Check className="size-3.5" />
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={mutations.decide.isPending}
          onClick={() => decide(false)}
        >
          Decline
        </Button>
      </div>
    </li>
  );
}
