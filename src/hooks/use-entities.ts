// Create, edit, close/reopen and archive portfolios, programmes and projects.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import {
  archiveEntity,
  changeProjectTier,
  closeEntity,
  createPortfolio,
  createProgramme,
  createProject,
  getProjectTierHistory,
  listArchived,
  reopenEntity,
  restoreEntity,
  updatePortfolio,
  updateProgramme,
  updateProject,
  type Kind,
  type PortfolioInput,
  type ProgrammeInput,
  type ProjectInput,
} from "@/services/entities";
import { importProjects } from "@/services/data-transfer";
import type { ProjectTier } from "@/data/types";
import { qk } from "@/services/query-keys";
import { invalidateRollups } from "./use-project-records";

// Lists refresh in the background after each write; a second action straight after a save
// still sends the right updated_at, because the shared write helper remembers its own writes.

export function useEntityMutations() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  // Any of these changes the lists and roll-ups at every level. Not awaited: dialogs close as
  // soon as the write succeeds and the lists refresh behind them.
  const onSettled = () => {
    void invalidateRollups(queryClient, orgId);
  };
  return {
    close: useMutation({
      mutationFn: (v: { kind: Kind; id: string; reason: string; lastSeen: string | null }) =>
        closeEntity(v.kind, v.id, v.reason, v.lastSeen),
      onSettled,
    }),
    reopen: useMutation({
      mutationFn: (v: { kind: Kind; id: string; lastSeen: string | null }) =>
        reopenEntity(v.kind, v.id, v.lastSeen),
      onSettled,
    }),
    archive: useMutation({
      mutationFn: (v: { kind: Kind; id: string; lastSeen: string | null }) =>
        archiveEntity(v.kind, v.id, v.lastSeen),
      onSettled,
    }),
    restore: useMutation({
      meta: { silent: true },
      mutationFn: (v: { kind: Kind; id: string; lastSeen: string | null }) =>
        restoreEntity(v.kind, v.id, v.lastSeen),
      // The archived list sits under the portfolios key, so it refreshes with the rest.
      onSettled,
    }),
    createPortfolio: useMutation({
      mutationFn: (v: { workspaceId: string; input: PortfolioInput }) =>
        createPortfolio(v.workspaceId, v.input),
      onSettled,
    }),
    updatePortfolio: useMutation({
      mutationFn: (v: { id: string; input: PortfolioInput; lastSeen: string | null }) =>
        updatePortfolio(v.id, v.input, v.lastSeen),
      onSettled,
    }),
    createProgramme: useMutation({ mutationFn: createProgramme, onSettled }),
    updateProgramme: useMutation({
      mutationFn: (v: { id: string; input: ProgrammeInput; lastSeen: string | null }) =>
        updateProgramme(v.id, v.input, v.lastSeen),
      onSettled,
    }),
    createProject: useMutation({ mutationFn: createProject, onSettled }),
    importProjects: useMutation({ mutationFn: importProjects, onSettled }),
    updateProject: useMutation({
      mutationFn: (v: { id: string; input: ProjectInput; lastSeen: string | null }) =>
        updateProject(v.id, v.input, v.lastSeen),
      onSettled,
    }),
    changeProjectTier: useMutation({
      mutationFn: (v: { id: string; tier: ProjectTier; reason: string; lastSeen: string | null }) =>
        changeProjectTier(v.id, v.tier, v.reason, v.lastSeen),
      onSettled,
    }),
  };
}

/** A project's tier changes with their reasons, newest first (any project member). */
export function useProjectTierHistory(projectId: string | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.projects.tierHistory(orgId, projectId ?? ""),
    queryFn: () => getProjectTierHistory(projectId ?? ""),
    enabled: Boolean(projectId),
  });
}

/** Archived portfolios, programmes and projects (Settings › Data). */
export function useArchivedItems() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...qk.portfolios.all(orgId), "archived"],
    queryFn: () => listArchived(orgId),
  });
}
