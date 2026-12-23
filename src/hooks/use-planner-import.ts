// Hooks over src/services/planner-import.ts. Everything is off unless VITE_PLANNER_IMPORT is on.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useOrgId } from "@/components/auth/organisation-provider";
import { plannerImport } from "@/lib/features";
import { qk } from "@/services/query-keys";
import {
  disconnectPlanner,
  getPlannerAccount,
  getPlannerSettings,
  getProjectPlannerLink,
  linkPlannerPlan,
  listMyPlans,
  listPlannerLinks,
  setPlannerCreatePeople,
  syncPlannerPlan,
  takeOverPlannerSync,
  syncSummary,
  importOnceSummary,
  unlinkPlannerPlan,
  type PlannerImportMode,
} from "@/services/planner-import";

export function usePlannerAccount(enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.planner.account(orgId),
    queryFn: getPlannerAccount,
    enabled: plannerImport && enabled,
    staleTime: 60_000,
  });
}

/** The caller's plans in Planner (asks Microsoft, so only when a picker is open). */
export function useMyPlannerPlans(enabled: boolean) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.planner.plans(orgId),
    queryFn: listMyPlans,
    enabled: plannerImport && enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function usePlannerLinks(enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.planner.links(orgId),
    queryFn: () => listPlannerLinks(orgId),
    enabled: plannerImport && enabled,
  });
}

export function useProjectPlannerLink(projectId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.planner.project(orgId, projectId),
    queryFn: () => getProjectPlannerLink(projectId),
    enabled: plannerImport && Boolean(projectId),
  });
}

export function usePlannerSettings() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.planner.settings(orgId),
    queryFn: () => getPlannerSettings(orgId),
    enabled: plannerImport,
  });
}

export function usePlannerMutations() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  const refresh = (projectId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ["org", orgId, "planner"] });
    if (projectId) {
      void queryClient.invalidateQueries({ queryKey: qk.projects.tasks(orgId, projectId) });
      void queryClient.invalidateQueries({ queryKey: ["org", orgId, "projects"] });
      // A sync can add people from Planner (no ORMO login).
      void queryClient.invalidateQueries({ queryKey: ["org", orgId, "resources"] });
    }
  };
  return {
    disconnect: useMutation({ mutationFn: disconnectPlanner, onSettled: () => refresh() }),
    link: useMutation({
      mutationFn: ({ projectId, planId }: { projectId: string; planId: string }) =>
        linkPlannerPlan(projectId, planId),
      onSettled: (_d, _e, v) => refresh(v.projectId),
    }),
    sync: useMutation({
      mutationFn: syncPlannerPlan,
      onSettled: (_d, _e, projectId) => refresh(projectId),
    }),
    unlink: useMutation({
      mutationFn: unlinkPlannerPlan,
      onSettled: (_d, _e, projectId) => refresh(projectId),
    }),
    setCreatePeople: useMutation({
      mutationFn: (on: boolean) => setPlannerCreatePeople(orgId, on),
      onSettled: () => refresh(),
    }),
    takeOver: useMutation({
      mutationFn: takeOverPlannerSync,
      onSettled: (_d, _e, projectId) => refresh(projectId),
    }),
  };
}

/** Imports a plan into a project and reports the result. */
/**
 * Imports a plan into a project. "sync" keeps it linked (read-only tasks, updated from Planner);
 * "once" copies it and then cuts the link, so the tasks become ordinary ORMO tasks
 * (docs/design/planner-sync-modes.md, modes 1 and 2).
 */
export function useImportPlan() {
  const mutations = usePlannerMutations();
  return (
    projectId: string,
    planId: string,
    options: { mode?: PlannerImportMode; onDone?: () => void } = {},
  ) =>
    mutations.link.mutate(
      { projectId, planId },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            toast.error(result.error ?? "The plan was linked, but the first sync failed.");
            if (options.mode === "once")
              toast.message(
                "The plan stays linked until a sync works. Then choose Stop syncing and manage in ORMO.",
              );
            options.onDone?.();
            return;
          }
          if (options.mode !== "once") {
            toast.success(syncSummary(result.result));
            options.onDone?.();
            return;
          }
          mutations.unlink.mutate(projectId, {
            onSuccess: () => toast.success(importOnceSummary(result.result)),
            onError: (e) =>
              toast.error(
                `The plan was imported but is still linked: ${e.message}. Choose Stop syncing and manage in ORMO on the project.`,
              ),
            onSettled: () => options.onDone?.(),
          });
        },
        onError: (e) => toast.error(e.message),
      },
    );
}
