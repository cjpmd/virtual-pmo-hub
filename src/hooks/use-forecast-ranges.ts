import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import { getForecastRanges, type ForecastRangeQuery } from "@/services/forecast-ranges";

/**
 * Forecast ranges from the database for the given projects (build plan 1.10). Disabled until a
 * last month is known. A failed read leaves the charts without a band rather than breaking them.
 */
export function useForecastRanges(query: Omit<ForecastRangeQuery, "orgId"> | null) {
  const orgId = useOrgId();
  const ids = query ? [...query.projectIds].sort() : [];
  const programmes = query?.programmeIds ? [...query.programmeIds].sort() : null;
  return useQuery({
    queryKey: [
      "org",
      orgId,
      "forecast-ranges",
      query?.scope ?? "",
      query?.toMonth ?? "",
      ids,
      programmes,
    ] as const,
    queryFn: () =>
      getForecastRanges({ ...query!, orgId, projectIds: ids, programmeIds: programmes }),
    enabled: Boolean(query && query.toMonth && ids.length),
    retry: 1,
    // A programme filter changes the key: keep the last band on screen until the new one loads.
    placeholderData: keepPreviousData,
  });
}
