// GL-31: hooks over src/services/project-sharing.ts.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import { qk } from "@/services/query-keys";
import {
  getProjectSharing,
  getShareTargets,
  listSharedWithMe,
  revokeShare,
  setShareAccess,
  shareProject,
  type ShareAccess,
} from "@/services/project-sharing";
import { useCan } from "@/hooks/use-permissions";

export function useProjectSharing(projectId: string | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.projects.sharing(orgId, projectId ?? ""),
    queryFn: () => getProjectSharing(projectId ?? ""),
    enabled: !!projectId,
    staleTime: 60_000,
  });
}

export function useShareTargets(projectId: string, enabled: boolean) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.projects.shareTargets(orgId, projectId),
    queryFn: () => getShareTargets(projectId),
    enabled,
  });
}

export function useSharedWithMe() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.projects.sharedWithMe(orgId),
    queryFn: () => listSharedWithMe(orgId),
    staleTime: 60_000,
  });
}

/** Whether the user can add tasks to any project: a contributor somewhere, or by a contribute share. */
export function useCanIssueTasks() {
  const contributor = useCan("contributor");
  const shared = useSharedWithMe().data;
  return contributor || Boolean(shared?.some((project) => project.access === "contribute"));
}

export function useSharingMutations(projectId: string) {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  // A share changes what people can see and edit across the project: reload project data.
  const onSettled = () => queryClient.invalidateQueries({ queryKey: qk.projects.all(orgId) });
  return {
    share: useMutation({
      meta: { silent: true }, // the dialog shows the error itself
      mutationFn: (input: {
        profileId?: string | undefined;
        workspaceId?: string | undefined;
        access: ShareAccess;
      }) => shareProject({ projectId, ...input }),
      onSettled,
    }),
    setAccess: useMutation({
      meta: { silent: true },
      mutationFn: (input: { shareId: string; access: ShareAccess }) =>
        setShareAccess(input.shareId, input.access),
      onSettled,
    }),
    revoke: useMutation({
      meta: { silent: true },
      mutationFn: (shareId: string) => revokeShare(shareId),
      onSettled,
    }),
  };
}
