import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import { qk } from "@/services/query-keys";
import {
  addRoadmapItem,
  createRoadmap,
  listRoadmaps,
  removeRoadmapItem,
  rescheduleRoadmapItem,
  type RoadmapItemInput,
  type RoadmapView,
} from "@/services/roadmaps";

/** Roadmaps live under the projects key, so project and health changes refresh linked items. */
export function useRoadmaps() {
  const orgId = useOrgId();
  return useQuery({ queryKey: qk.roadmaps(orgId), queryFn: () => listRoadmaps(orgId) });
}

export function useRescheduleRoadmapItem() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      start,
      finish,
      lastSeen,
    }: {
      id: string;
      start: string;
      finish: string;
      lastSeen: string | null;
    }) => rescheduleRoadmapItem(id, start, finish, lastSeen),
    onSettled: () => queryClient.invalidateQueries({ queryKey: qk.roadmaps(orgId) }),
  });
}

/** Create a roadmap, and add or remove its items (PMO). */
export function useRoadmapMutations() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  const onSettled = () => queryClient.invalidateQueries({ queryKey: qk.roadmaps(orgId) });
  return {
    create: useMutation({ meta: { silent: true }, mutationFn: createRoadmap, onSettled }),
    add: useMutation({
      meta: { silent: true },
      mutationFn: (args: { roadmap: RoadmapView; input: RoadmapItemInput }) =>
        addRoadmapItem(args.roadmap, args.input),
      onSettled,
    }),
    remove: useMutation({ meta: { silent: true }, mutationFn: removeRoadmapItem, onSettled }),
  };
}
