// Hooks over src/services/access.ts and src/services/mfa.ts (GL-24, GL-28, GL-29).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import {
  getMemberSecurity,
  getSessionSettings,
  listSignInEvents,
  setSessionRules,
  setTwoStepRequired,
} from "@/services/access";
import { listTotpFactors, removeTotpFactor, twoStepFactorsKey } from "@/services/mfa";
import { qk } from "@/services/query-keys";

export function useSessionSettings() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.members.sessionSettings(orgId),
    queryFn: () => getSessionSettings(orgId),
  });
}

export function useSessionRuleMutations() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: qk.members.sessionSettings(orgId) });
  return {
    setRules: useMutation({
      meta: { silent: true },
      mutationFn: (input: { maxHours: number | null; idleMinutes: number | null }) =>
        setSessionRules(orgId, input.maxHours, input.idleMinutes),
      onSettled: refresh,
    }),
    setTwoStep: useMutation({
      meta: { silent: true },
      mutationFn: (required: boolean) => setTwoStepRequired(orgId, required),
      onSettled: refresh,
    }),
  };
}

/** Admins only: two-step status and last sign-in per member. */
export function useMemberSecurity(enabled: boolean) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.members.security(orgId),
    queryFn: () => getMemberSecurity(orgId),
    enabled,
  });
}

/** Admins only: sign-in history between two ISO timestamps. */
export function useSignInEvents(from: string, to: string, enabled: boolean) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.members.signInEvents(orgId, from, to),
    queryFn: () => listSignInEvents(orgId, from, to),
    enabled,
  });
}

/** The signed-in person's authenticator apps. */
export function useTotpFactors() {
  return useQuery({ queryKey: twoStepFactorsKey, queryFn: listTotpFactors });
}

export function useRemoveTotpFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: removeTotpFactor,
    onSettled: () => queryClient.invalidateQueries({ queryKey: twoStepFactorsKey }),
  });
}
