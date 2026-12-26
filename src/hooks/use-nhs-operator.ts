import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrganisation } from "@/components/auth/organisation-provider";
import { useUser } from "@/components/auth/session-provider";
import {
  decideNhsClaim,
  getNhsMergerNotice,
  getOperatorAccess,
  listNhsClaims,
  listNhsRegisterChecks,
  type NhsClaimDecision,
} from "@/services/nhs-operator";
import { qk } from "@/services/query-keys";
import { useSettings } from "@/services/settings";

/** Whether the signed-in person runs ORMO (GL-36). Changes only in the SQL editor. */
export function useOperatorAccess() {
  const user = useUser();
  return useQuery({
    queryKey: qk.nhsOperator(user.id),
    queryFn: getOperatorAccess,
    staleTime: 30 * 60_000,
  });
}

export function useNhsClaims() {
  const user = useUser();
  return useQuery({ queryKey: [...qk.nhsOperator(user.id), "claims"], queryFn: listNhsClaims });
}

export function useNhsRegisterChecks() {
  const user = useUser();
  return useQuery({
    queryKey: [...qk.nhsOperator(user.id), "checks"],
    queryFn: listNhsRegisterChecks,
  });
}

export function useDecideNhsClaim() {
  const user = useUser();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (input: { claimId: string; decision: NhsClaimDecision; note?: string }) =>
      decideNhsClaim(input.claimId, input.decision, input.note),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: [...qk.nhsOperator(user.id), "claims"] }),
  });
}

/** For admins of an NHS organisation: its entry closed in a merger. */
export function useNhsMergerNotice() {
  const { organisation } = useOrganisation();
  const nhs = useSettings().modules.pack === "nhs";
  return useQuery({
    queryKey: qk.nhsMergerNotice(organisation.organisationId),
    queryFn: () => getNhsMergerNotice(organisation.organisationId),
    enabled: nhs && organisation.role === "admin" && !organisation.isDemo,
    staleTime: 60 * 60_000,
  });
}
