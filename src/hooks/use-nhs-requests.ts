import { useQuery } from "@tanstack/react-query";
import { listMyNhsRequests } from "@/services/nhs-directory";
import { qk } from "@/services/query-keys";

/** The person's waiting NHS requests. Looks again every 30 seconds, so a decision shows. */
export function useMyNhsRequests(userId: string) {
  return useQuery({
    queryKey: [...qk.nhsDirectory(userId), "requests"],
    queryFn: () => listMyNhsRequests(userId),
    refetchInterval: (query) => (query.state.data?.length ? 30_000 : false),
  });
}
