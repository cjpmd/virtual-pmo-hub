// GL-30: hooks over src/services/people.ts (Resources › People).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOrgId } from "@/components/auth/organisation-provider";
import {
  addPerson,
  linkPersonToMember,
  listDirectory,
  listTeams,
  removePerson,
  setPersonActive,
  updatePerson,
  type DirectoryPerson,
  type PersonInput,
} from "@/services/people";
import { qk } from "@/services/query-keys";

export function usePeopleDirectory() {
  const orgId = useOrgId();
  return useQuery({ queryKey: qk.resources.directory(orgId), queryFn: () => listDirectory(orgId) });
}

export function useTeams() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: qk.lookups(orgId, "team"),
    queryFn: () => listTeams(orgId),
    staleTime: 5 * 60_000,
  });
}

export function usePeopleMutations() {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  // People appear in every picker (usePeople) and in resource planning: refresh all of them.
  const onSettled = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["org", orgId, "resources"] }),
      queryClient.invalidateQueries({ queryKey: qk.resources.planning(orgId) }),
    ]);
  return {
    add: useMutation({
      meta: { silent: true }, // the dialog shows the error itself
      mutationFn: (input: PersonInput) => addPerson(orgId, input),
      onSettled,
    }),
    update: useMutation({
      meta: { silent: true },
      mutationFn: (input: { person: DirectoryPerson; values: PersonInput }) =>
        updatePerson(input.person, input.values),
      onSettled,
    }),
    setActive: useMutation({
      mutationFn: (input: { person: DirectoryPerson; active: boolean }) =>
        setPersonActive(input.person, input.active),
      onSettled,
    }),
    remove: useMutation({
      meta: { silent: true },
      mutationFn: (resourceId: string) => removePerson(resourceId),
      onSettled,
    }),
    link: useMutation({
      meta: { silent: true },
      mutationFn: (input: { resourceId: string; profileId: string }) =>
        linkPersonToMember(input.resourceId, input.profileId),
      onSettled,
    }),
  };
}
