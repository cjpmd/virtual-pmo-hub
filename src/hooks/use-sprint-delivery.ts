// Hooks over src/services/sprint-delivery.ts: a project's backlog, sprints and settings (3.2).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import { qk } from "@/services/query-keys";
import {
  addItem,
  closeSprint,
  createSprint,
  deleteItem,
  deleteSprint,
  loadDelivery,
  saveSettings,
  startSprint,
  updateItem,
  updateSprint,
  type ItemPatch,
  type SprintPatch,
} from "@/services/sprint-delivery";
import type { DeliverySettings, ProjectDelivery, Sprint, WorkItem } from "@/services/sprints";

export function useDelivery(projectId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.projects.delivery(orgId, projectId),
    queryFn: () => loadDelivery(orgId, projectId),
  });
}

/** Every write reloads the delivery data and the project's task lists, which show the same rows. */
export function useDeliveryMutations(d: ProjectDelivery) {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.projects.delivery(orgId, d.projectId) }),
      queryClient.invalidateQueries({ queryKey: qk.projects.tasks(orgId, d.projectId) }),
      queryClient.invalidateQueries({ queryKey: qk.projects.allTasks(orgId) }),
    ]);
  return {
    addItem: useMutation({ mutationFn: (title: string) => addItem(d, title), onSettled: refresh }),
    updateItem: useMutation({
      mutationFn: (input: { item: WorkItem; patch: ItemPatch }) =>
        updateItem(d, input.item, input.patch),
      onSettled: refresh,
    }),
    deleteItem: useMutation({
      mutationFn: (item: WorkItem) => deleteItem(item),
      onSettled: refresh,
    }),
    saveSettings: useMutation({
      mutationFn: (patch: Partial<DeliverySettings>) => saveSettings(d, patch),
      onSettled: refresh,
    }),
    createSprint: useMutation({ mutationFn: () => createSprint(d), onSettled: refresh }),
    updateSprint: useMutation({
      mutationFn: (input: { sprint: Sprint; patch: SprintPatch }) =>
        updateSprint(input.sprint, input.patch),
      onSettled: refresh,
    }),
    deleteSprint: useMutation({
      mutationFn: (sprint: Sprint) => deleteSprint(sprint),
      onSettled: refresh,
    }),
    // Start and close show their own errors (Sprints view, close dialog).
    startSprint: useMutation({
      meta: { silent: true },
      mutationFn: (sprint: Sprint) => startSprint(sprint),
      onSettled: refresh,
    }),
    closeSprint: useMutation({
      meta: { silent: true },
      mutationFn: (input: { sprint: Sprint; carry: "next" | "backlog" }) =>
        closeSprint(d, input.sprint, input.carry),
      onSettled: refresh,
    }),
  };
}

export type DeliveryMutations = ReturnType<typeof useDeliveryMutations>;
