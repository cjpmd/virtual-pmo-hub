// GL-35: the NHS directory on organisation setup (find your organisation, ask to join it, or be the
// first from it). The database decides everything (GL-34): who is already on ORMO is only shown to
// people with a confirmed NHS email address, and an admin approves every request.
import { supabase } from "@/integrations/supabase/client";
import { TERMS_VERSION } from "@/lib/legal";
import type { NhsKind, NhsNation, NhsPlace } from "@/lib/nhs-search";
import { notifyRequested, rpc, type JoinableWorkspace, type JoinTeamChoice } from "./members";
import { ServiceError } from "./service-error";

export interface NhsOrganisation extends NhsPlace {
  /** Null without a confirmed NHS email address, as are the fields below. */
  onOrmo: boolean | null;
  takesRequests: boolean | null;
  isMember: boolean | null;
  requestStatus: "pending" | "approved" | "declined" | "withdrawn" | null;
}

/** The person's waiting request to an NHS organisation. */
export interface NhsRequest {
  id: string;
  nhsKey: string;
  workspaceId: string | null;
  newWorkspaceName: string | null;
}

/** True when the list on screen is out of date: someone got there first, or it was released. */
export const isNhsListStale = (error: unknown) =>
  error instanceof ServiceError &&
  (error.code === "nhs_org_exists" || error.code === "nhs_org_not_on_ormo");

export async function listNhsDirectory(): Promise<NhsOrganisation[]> {
  const rows = await rpc(supabase.rpc("nhs_directory_list"), "Loading the NHS list");
  return (rows ?? []).map((row) => ({
    key: row.key,
    name: row.name,
    nation: row.nation as NhsNation,
    kind: row.kind as NhsKind,
    area: row.area,
    alsoKnownAs: row.also_known_as,
    onOrmo: row.on_ormo,
    takesRequests: row.takes_requests,
    isMember: row.is_member,
    requestStatus: (row.request_status as NhsOrganisation["requestStatus"]) ?? null,
  }));
}

/** The signed-in person's waiting NHS requests, newest first. */
export async function listMyNhsRequests(userId: string): Promise<NhsRequest[]> {
  const rows = await rpc(
    supabase
      .from("organisation_join_requests")
      .select("id, nhs_key, workspace_id, new_workspace_name")
      .eq("profile_id", userId)
      .eq("status", "pending")
      .not("nhs_key", "is", null)
      .order("created_at", { ascending: false }),
    "Loading your request",
  );
  return (rows ?? []).flatMap((row) =>
    row.nhs_key
      ? [
          {
            id: row.id,
            nhsKey: row.nhs_key,
            workspaceId: row.workspace_id,
            newWorkspaceName: row.new_workspace_name,
          },
        ]
      : [],
  );
}

export async function listNhsWorkspaces(key: string): Promise<JoinableWorkspace[]> {
  const rows = await rpc(
    supabase.rpc("nhs_joinable_workspaces", { p_key: key }),
    "Loading the directorates and teams",
  );
  return (rows ?? []).map((row) => ({
    id: row.workspace_id,
    name: row.name,
    description: row.description || null,
  }));
}

/** Sends the request, then emails the admins (best effort). */
export async function requestToJoinNhs(key: string, message: string, team: JoinTeamChoice) {
  const requestId = await rpc(
    supabase.rpc("request_to_join_nhs", {
      p_key: key,
      ...(message.trim() ? { p_message: message.trim() } : {}),
      ...(team.kind === "existing" ? { p_workspace_id: team.workspaceId } : {}),
      ...(team.kind === "new" ? { p_new_workspace_name: team.name.trim() } : {}),
    }),
    "Sending your request",
  );
  await notifyRequested(requestId);
  return requestId;
}

/**
 * Sets up an NHS organisation as its first person: the organisation, its first directorate or team,
 * the NHS defaults and the accepted terms, all or nothing. Returns the organisation's id.
 */
export const createNhsOrganisation = (key: string, firstTeam: string) =>
  rpc(
    supabase.rpc("create_nhs_organisation", {
      p_key: key,
      p_first_workspace: firstTeam.trim(),
      p_terms_version: TERMS_VERSION,
    }),
    "Setting up your organisation",
  );
