// GL-30: Resources › People. Everyone the organisation names on its work, with or without an
// ORMO login. A person without a login is a resources row with no profile_id (and not a
// placeholder); managers and above add and edit them, and joining ORMO with the same email
// address turns the record into the member's own (private.link_profile_to_resource).
import { supabase } from "@/integrations/supabase/client";
import { unwrap, fromPostgrest } from "./service-error";
import type { NewRow } from "./db";
import { insertRow, updateRow } from "./write";

export interface DirectoryPerson {
  id: string;
  name: string;
  email: string | null;
  jobTitle: string;
  teamId: string | null;
  team: string;
  isBookable: boolean;
  isActive: boolean;
  /** True when the record belongs to an ORMO member (has a login). */
  hasLogin: boolean;
  updatedAt: string;
}

export interface PersonInput {
  name: string;
  email: string;
  jobTitle: string;
  teamId: string | null;
  isBookable: boolean;
}

export type PeopleFilter = "all" | "login" | "no_login" | "inactive";

export async function listDirectory(orgId: string): Promise<DirectoryPerson[]> {
  const [people, teams] = await Promise.all([
    supabase
      .from("resources")
      .select("id, name, email, job_title, team_id, is_bookable, is_active, profile_id, updated_at")
      .eq("organisation_id", orgId)
      .eq("is_placeholder", false)
      .order("name"),
    supabase
      .from("lookup_values")
      .select("id, label")
      .eq("organisation_id", orgId)
      .eq("list_key", "team"),
  ]);
  const teamName = new Map(unwrap(teams, "Loading teams").map((row) => [row.id, row.label]));
  return unwrap(people, "Loading people").map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    jobTitle: row.job_title ?? "",
    teamId: row.team_id,
    team: (row.team_id && teamName.get(row.team_id)) || "",
    isBookable: row.is_bookable,
    isActive: row.is_active,
    hasLogin: row.profile_id !== null,
    updatedAt: row.updated_at,
  }));
}

export async function listTeams(orgId: string): Promise<{ id: string; label: string }[]> {
  return unwrap(
    await supabase
      .from("lookup_values")
      .select("id, label")
      .eq("organisation_id", orgId)
      .eq("list_key", "team")
      .eq("is_active", true)
      .order("sort_order"),
    "Loading teams",
  );
}

const cleanEmail = (value: string) => value.trim().toLowerCase() || null;

export const addPerson = (orgId: string, input: PersonInput) =>
  insertRow(
    "resources",
    {
      organisation_id: orgId,
      name: input.name.trim(),
      email: cleanEmail(input.email),
      job_title: input.jobTitle.trim() || null,
      team_id: input.teamId,
      is_bookable: input.isBookable,
    } as NewRow<"resources">,
    "Adding the person",
  );

/** Members' own records keep their sign-in address: only people without a login send email. */
export const updatePerson = (person: DirectoryPerson, input: PersonInput) =>
  updateRow(
    "resources",
    person.id,
    {
      name: input.name.trim(),
      ...(person.hasLogin ? {} : { email: cleanEmail(input.email) }),
      job_title: input.jobTitle.trim() || null,
      team_id: input.teamId,
      is_bookable: input.isBookable,
    },
    { context: "Saving the person", lastSeen: person.updatedAt },
  );

export const setPersonActive = (person: DirectoryPerson, active: boolean) =>
  updateRow(
    "resources",
    person.id,
    { is_active: active },
    {
      context: active ? "Restoring the person" : "Deactivating the person",
      lastSeen: person.updatedAt,
    },
  );

/** "deleted" when nothing named them; "anonymised" when records keep a "Removed person" name. */
export async function removePerson(resourceId: string): Promise<"deleted" | "anonymised"> {
  const { data, error } = await supabase.rpc("remove_person", { p_resource: resourceId });
  if (error) throw fromPostgrest(error, "Removing the person");
  return data === "deleted" ? "deleted" : "anonymised";
}

export async function linkPersonToMember(resourceId: string, profileId: string) {
  const { error } = await supabase.rpc("link_person_to_member", {
    p_resource: resourceId,
    p_profile: profileId,
  });
  if (error) throw fromPostgrest(error, "Linking the person");
}

/** Pure: the directory filtered by the chosen view and a search text (name, email, title, team). */
export function filterDirectory(people: DirectoryPerson[], filter: PeopleFilter, search: string) {
  const text = search.trim().toLowerCase();
  return people.filter((person) => {
    if (filter === "inactive" ? person.isActive : !person.isActive) return false;
    if (filter === "login" && !person.hasLogin) return false;
    if (filter === "no_login" && person.hasLogin) return false;
    if (!text) return true;
    return [person.name, person.email ?? "", person.jobTitle, person.team].some((value) =>
      value.toLowerCase().includes(text),
    );
  });
}

/** Pure: whether a form's email would clash with someone else's in the directory. */
export function emailTaken(people: DirectoryPerson[], email: string, exceptId?: string) {
  const value = email.trim().toLowerCase();
  return (
    !!value && people.some((p) => p.id !== exceptId && (p.email ?? "").toLowerCase() === value)
  );
}
