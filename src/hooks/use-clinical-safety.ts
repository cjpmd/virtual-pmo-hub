// Clinical safety (NHS-6): queries and mutations for the project's Clinical safety tab, the register
// and Settings. Every change refreshes all of the organisation's clinical safety queries (and
// milestones and projects, since the gate depends on both), as one hazard change moves the
// project's readiness, the register and the gaps list together.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useOrgId } from "@/components/auth/organisation-provider";
import { DEFAULT_MATRIX_KEY, type SafetyDocumentKind } from "@/data/clinical-safety";
import { useModule } from "@/lib/modules";
import {
  addControl,
  addHazard,
  decideDocument,
  deleteDraftDocument,
  getProjectClinicalSafety,
  getReadiness,
  listClinicalMatrices,
  listClinicalSafetyGaps,
  listClinicalSafetyProjects,
  listHazardControls,
  listHazardHistory,
  listHazards,
  listOwnerOptions,
  listProjectFiles,
  listSafetyDocuments,
  listSafetySteps,
  removeControl,
  saveControl,
  saveDocument,
  saveHazard,
  saveProjectSettings,
  setOrgClinicalSafetySettings,
  setUpClinicalSafety,
  startDocumentVersion,
  submitDocument,
  type ControlInput,
  type HazardInput,
  type OrgClinicalSafetySettings,
  type ProjectSettingsEdit,
} from "@/services/clinical-safety";
import { listGovernanceRoleHolders } from "@/services/modules";
import { qk } from "@/services/query-keys";
import { errorMessage } from "@/services/service-error";
import { useSettings } from "@/services/settings";

/** Everything the project tab shows, in one query (null settings when not set up yet). */
export function useProjectClinicalSafety(projectId: string) {
  const orgId = useOrgId();
  const enabled = useModule("clinical_safety");
  return useQuery({
    queryKey: qk.clinicalSafety.project(orgId, projectId),
    enabled,
    queryFn: async () => {
      const [settings, hazards, controls, documents, readiness] = await Promise.all([
        getProjectClinicalSafety(projectId),
        listHazards(projectId),
        listHazardControls(projectId),
        listSafetyDocuments(projectId),
        getReadiness(projectId),
      ]);
      const steps = await listSafetySteps(
        documents.map((d) => d.gateId).filter((id): id is string => !!id),
      );
      return { settings, hazards, controls, documents, steps, readiness };
    },
  });
}

export function useHazardHistory(hazardId: string | null) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.clinicalSafety.history(orgId, hazardId ?? ""),
    enabled: !!hazardId,
    queryFn: () => listHazardHistory(hazardId as string),
  });
}

/** The organisation's clinical matrix first, then every other matrix it can read. */
export function useClinicalMatrices() {
  const orgId = useOrgId();
  const key = useSettings().modules.clinicalSafety?.matrixKey ?? DEFAULT_MATRIX_KEY;
  return useQuery({
    queryKey: qk.clinicalSafety.matrices(orgId, key),
    queryFn: () => listClinicalMatrices(orgId, key),
    staleTime: 5 * 60_000,
  });
}

/** Holders of the clinical_safety_officer governance role (deputies flagged). */
export function useCsoHolders() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...qk.governanceRoles(orgId), "holders"],
    queryFn: () => listGovernanceRoleHolders(orgId),
    select: (holders) => holders.filter((h) => h.roleKey === "clinical_safety_officer"),
  });
}

export function useOwnerOptions() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...qk.clinicalSafety.all(orgId), "owners"],
    queryFn: () => listOwnerOptions(orgId),
    staleTime: 5 * 60_000,
  });
}

export function useProjectFiles(projectId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...qk.clinicalSafety.project(orgId, projectId), "files"],
    queryFn: () => listProjectFiles(projectId),
  });
}

export function useClinicalSafetyRegister() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.clinicalSafety.register(orgId),
    queryFn: listClinicalSafetyProjects,
  });
}

export function useClinicalSafetyGaps() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.clinicalSafety.gaps(orgId),
    queryFn: () => listClinicalSafetyGaps(orgId),
  });
}

export function useClinicalSafetyMutations(projectId: string) {
  const orgId = useOrgId();
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: qk.clinicalSafety.all(orgId) }),
      client.invalidateQueries({ queryKey: qk.projects.milestones(orgId, projectId) }),
    ]);
  const onError = (error: unknown) => toast.error(errorMessage(error));
  const options = { meta: { silent: true }, onError } as const;
  const done = (message?: string) => async () => {
    await refresh();
    if (message) toast.success(message);
  };
  return {
    setUp: useMutation({
      ...options,
      mutationFn: (edit: ProjectSettingsEdit) => setUpClinicalSafety(projectId, edit),
      onSuccess: done("Clinical safety set up."),
    }),
    saveSettings: useMutation({
      ...options,
      mutationFn: (input: { id: string; edit: ProjectSettingsEdit; lastSeen: string }) =>
        saveProjectSettings(input.id, input.edit, input.lastSeen),
      onSuccess: done("Saved."),
    }),
    addHazard: useMutation({
      ...options,
      mutationFn: (input: HazardInput) => addHazard(projectId, input),
      onSuccess: done("Hazard added."),
    }),
    saveHazard: useMutation({
      ...options,
      mutationFn: (input: { id: string; hazard: HazardInput; lastSeen: string }) =>
        saveHazard(input.id, input.hazard, input.lastSeen),
      onSuccess: done("Hazard saved."),
    }),
    addControl: useMutation({
      ...options,
      mutationFn: (input: { hazardId: string; control: ControlInput; sortOrder: number }) =>
        addControl(projectId, input.hazardId, input.control, input.sortOrder),
      onSuccess: done(),
    }),
    saveControl: useMutation({
      ...options,
      mutationFn: (input: { id: string; control: ControlInput; lastSeen: string }) =>
        saveControl(input.id, input.control, input.lastSeen),
      onSuccess: done(),
    }),
    removeControl: useMutation({
      ...options,
      mutationFn: (id: string) => removeControl(id),
      onSuccess: done(),
    }),
    startVersion: useMutation({
      ...options,
      mutationFn: (input: {
        kind: SafetyDocumentKind;
        title?: string | undefined;
        summary?: string | undefined;
      }) => startDocumentVersion(projectId, input.kind, input),
      onSuccess: done("New draft started."),
    }),
    saveDocument: useMutation({
      ...options,
      mutationFn: (input: {
        id: string;
        edit: { title?: string; summary?: string; documentId?: string | null };
        lastSeen: string;
      }) => saveDocument(input.id, input.edit, input.lastSeen),
      onSuccess: done("Saved."),
    }),
    deleteDraft: useMutation({
      ...options,
      mutationFn: (id: string) => deleteDraftDocument(id),
      onSuccess: done("Draft deleted."),
    }),
    /** Saves the draft, then submits (one click for the person). */
    submit: useMutation({
      ...options,
      mutationFn: async (input: {
        id: string;
        edit: { title?: string; summary?: string; documentId?: string | null };
        lastSeen: string;
      }) => {
        const written = await saveDocument(input.id, input.edit, input.lastSeen);
        return submitDocument(input.id, written.updatedAt ?? undefined);
      },
      onSuccess: done("Submitted for CSO sign-off."),
    }),
    decide: useMutation({
      ...options,
      mutationFn: (input: {
        stepId: string;
        decision: "approved" | "rejected";
        comment?: string;
      }) => decideDocument(input.stepId, input.decision, input.comment),
      onSuccess: done("Decision recorded."),
    }),
  };
}

export function useOrgClinicalSafetySettings() {
  const orgId = useOrgId();
  const client = useQueryClient();
  return useMutation({
    meta: { silent: true },
    onError: (error: unknown) => toast.error(errorMessage(error)),
    mutationFn: (settings: OrgClinicalSafetySettings) =>
      setOrgClinicalSafetySettings(orgId, settings),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: qk.settings(orgId) }),
        client.invalidateQueries({ queryKey: qk.clinicalSafety.all(orgId) }),
      ]);
      toast.success("Clinical safety settings saved.");
    },
  });
}
