// GL-31: sharing a project with people or another workspace in the same organisation.
// Everything goes through the definer RPCs in migration 20261210110000_gl_31_project_sharing;
// the database decides who may share, and which records a share opens.
import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { fromPostgrest } from "./service-error";

export type ShareAccess = "view" | "contribute";
/** How the signed-in person sees a project: through its workspace, or through a share. */
export type ProjectAccess = "member" | ShareAccess;

export interface ProjectShare {
  id: string;
  kind: "person" | "workspace";
  profileId: string | null;
  workspaceId: string | null;
  name: string;
  access: ShareAccess;
  /** People only: false when they're a viewer, so they can only view. */
  paidRole: boolean | null;
  sharedBy: string;
  sharedAt: string;
}

export interface ProjectSharing {
  access: ProjectAccess;
  canShare: boolean;
  homeWorkspaceId: string;
  homeWorkspaceName: string;
  /** The share made to me personally, which I can leave. */
  myShareId: string | null;
  /** Shown to members of the project's own workspace. */
  shares: ProjectShare[];
}

export interface ShareTargets {
  people: {
    profileId: string;
    name: string;
    jobTitle: string | null;
    paidRole: boolean;
    hasAccess: boolean;
  }[];
  workspaces: { id: string; name: string }[];
}

export interface SharedProject {
  projectId: string;
  code: string;
  name: string;
  state: string;
  homeWorkspaceName: string;
  access: ShareAccess;
  overall: string | null;
  sharedBy: string;
  sharedAt: string;
}

// Raw JSON from project_sharing / project_share_targets (snake_case, as the SQL builds it).
interface RawShare {
  id?: string;
  kind?: string;
  profile_id?: string | null;
  workspace_id?: string | null;
  name?: string;
  access?: string;
  paid_role?: boolean | null;
  shared_by?: string;
  shared_at?: string;
}
interface RawSharing {
  access?: string;
  can_share?: boolean;
  home_workspace_id?: string;
  home_workspace_name?: string | null;
  my_share_id?: string | null;
  shares?: RawShare[];
}
interface RawTargets {
  people?: {
    profile_id?: string;
    name?: string;
    job_title?: string | null;
    paid_role?: boolean;
    has_access?: boolean;
  }[];
  workspaces?: { id?: string; name?: string }[];
}

const isObject = (value: Json | null): value is { [key: string]: Json | undefined } =>
  !!value && typeof value === "object" && !Array.isArray(value);

export function parseSharing(value: Json | null): ProjectSharing | null {
  if (!isObject(value)) return null;
  const row = value as unknown as RawSharing;
  return {
    access: (row.access ?? "view") as ProjectAccess,
    canShare: row.can_share === true,
    homeWorkspaceId: row.home_workspace_id ?? "",
    homeWorkspaceName: row.home_workspace_name ?? "another workspace",
    myShareId: row.my_share_id ?? null,
    shares: (row.shares ?? []).map((share) => ({
      id: share.id ?? "",
      kind: share.kind === "workspace" ? "workspace" : "person",
      profileId: share.profile_id ?? null,
      workspaceId: share.workspace_id ?? null,
      name: share.name ?? "",
      access: share.access === "contribute" ? "contribute" : "view",
      paidRole: typeof share.paid_role === "boolean" ? share.paid_role : null,
      sharedBy: share.shared_by ?? "",
      sharedAt: share.shared_at ?? "",
    })),
  };
}

export function parseTargets(value: Json | null): ShareTargets {
  const row = (isObject(value) ? value : {}) as unknown as RawTargets;
  return {
    people: (row.people ?? []).map((person) => ({
      profileId: person.profile_id ?? "",
      name: person.name ?? "",
      jobTitle: person.job_title ?? null,
      paidRole: person.paid_role === true,
      hasAccess: person.has_access === true,
    })),
    workspaces: (row.workspaces ?? []).map((workspace) => ({
      id: workspace.id ?? "",
      name: workspace.name ?? "",
    })),
  };
}

export async function getProjectSharing(projectId: string): Promise<ProjectSharing | null> {
  const { data, error } = await supabase.rpc("project_sharing", { p_project: projectId });
  if (error) throw fromPostgrest(error, "Loading sharing");
  return parseSharing(data);
}

export async function getShareTargets(projectId: string): Promise<ShareTargets> {
  const { data, error } = await supabase.rpc("project_share_targets", { p_project: projectId });
  if (error) throw fromPostgrest(error, "Loading people and workspaces");
  return parseTargets(data);
}

export async function shareProject(input: {
  projectId: string;
  profileId?: string | undefined;
  workspaceId?: string | undefined;
  access: ShareAccess;
}) {
  const { error } = await supabase.rpc("share_project", {
    p_project: input.projectId,
    ...(input.profileId ? { p_profile: input.profileId } : {}),
    ...(input.workspaceId ? { p_workspace: input.workspaceId } : {}),
    p_access: input.access,
  });
  if (error) throw fromPostgrest(error, "Sharing the project");
}

export async function setShareAccess(shareId: string, access: ShareAccess) {
  const { error } = await supabase.rpc("set_project_share_access", {
    p_share: shareId,
    p_access: access,
  });
  if (error) throw fromPostgrest(error, "Changing access");
}

export async function revokeShare(shareId: string) {
  const { error } = await supabase.rpc("revoke_project_share", { p_share: shareId });
  if (error) throw fromPostgrest(error, "Stopping sharing");
}

export async function listSharedWithMe(orgId: string): Promise<SharedProject[]> {
  const { data, error } = await supabase.rpc("projects_shared_with_me", { p_org: orgId });
  if (error) throw fromPostgrest(error, "Loading projects shared with you");
  return (data ?? []).map((row) => ({
    projectId: row.project_id,
    code: row.code,
    name: row.name,
    state: row.state,
    homeWorkspaceName: row.home_workspace_name,
    access: row.access === "contribute" ? "contribute" : "view",
    overall: row.overall,
    sharedBy: row.shared_by,
    sharedAt: row.shared_at,
  }));
}

export const accessLabel = (access: ProjectAccess) =>
  access === "contribute" ? "Can contribute" : access === "view" ? "View only" : "Member";
