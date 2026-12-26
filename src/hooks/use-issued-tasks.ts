// Hooks over src/services/issued-tasks.ts.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import {
  issueTasks,
  loadIssuedTasks,
  loadPeopleWithoutAccess,
  markReminderSent,
  respondToOffer,
  type OfferResponse,
} from "@/services/issued-tasks";
import { qk } from "@/services/query-keys";
import { invalidateRollups } from "./use-project-records";

export function useIssuedTasks() {
  const orgId = useOrgId();
  return useQuery({ queryKey: qk.issuedTasks(orgId), queryFn: () => loadIssuedTasks(orgId) });
}

/** Ids of the people who can't open the project, so can't be issued a task on it. */
export function usePeopleWithoutAccess(projectId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.peopleWithoutAccess(orgId, projectId),
    queryFn: () => loadPeopleWithoutAccess(projectId),
    enabled: !!projectId,
  });
}

export function useIssuedTaskMutations() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  // Issued tasks are work items, so task counts and health refresh too (issuedTasks sits under projects).
  // Not awaited: the write is done, so the form shouldn't stay open while every list reloads.
  const onSettled = () => {
    void invalidateRollups(queryClient, orgId);
  };
  return {
    issue: useMutation({ mutationFn: issueTasks, onSettled }),
    respond: useMutation({
      mutationFn: ({ offerId, answer }: { offerId: string; answer: OfferResponse }) =>
        respondToOffer(offerId, answer),
      onSettled,
    }),
    remind: useMutation({ mutationFn: markReminderSent, onSettled }),
  };
}
