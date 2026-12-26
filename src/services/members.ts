// Members, invitations, seats and join requests (work package 2.1). Reads and writes go through
// the 2.1 RPCs (permission, seat and rate-limit checks run in the database) and the edge
// functions send-invite, notify-join-request and manage-subscription. See docs/invites-and-seats.md.
import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { AppRole } from "./auth";
import { invokeFunction } from "./functions";
import { fromPostgrest, ServiceError } from "./service-error";

// ---------------------------------------------------------------------------------------------
// Roles, tiers and seats (pure)
// ---------------------------------------------------------------------------------------------

/** What the app shows: admins and members use a paid seat, viewers are free. */
export type MemberTier = "admin" | "member" | "viewer";

export interface RoleChoice {
  role: AppRole;
  label: string;
  tier: MemberTier;
  description: string;
}

export const ROLE_CHOICES: RoleChoice[] = [
  {
    role: "admin",
    label: "Admin",
    tier: "admin",
    description: "Everything PMO can do, plus organisation settings and members. Paid seat.",
  },
  {
    role: "pmo",
    label: "PMO",
    tier: "member",
    description: "Portfolio assurance and governance across every workspace. Paid seat.",
  },
  {
    role: "manager",
    label: "Manager",
    tier: "member",
    description:
      "Runs programmes and projects in a workspace, including deleting records. Paid seat.",
  },
  {
    role: "contributor",
    label: "Contributor",
    tier: "member",
    description: "Edits projects, RAID, milestones, benefits and tasks in a workspace. Paid seat.",
  },
  {
    role: "viewer",
    label: "Viewer",
    tier: "viewer",
    description: "Free, read-only, plus items personally assigned to them.",
  },
];

export const roleLabel = (role: AppRole) =>
  ROLE_CHOICES.find((choice) => choice.role === role)?.label ?? role;

/** The tier of an organisation role on its own (a viewer may still be a member through a workspace role). */
export const tierOfRole = (role: AppRole): MemberTier =>
  role === "admin" ? "admin" : role === "viewer" ? "viewer" : "member";

export const usesPaidSeat = (role: AppRole) => role !== "viewer";

export interface SeatUsage {
  /** Paid members plus unexpired paid-role invitations. */
  used: number;
  /** The trial allowance, the purchased seats (lower once a reduction is scheduled), or 0. */
  limit: number;
  paidMembers: number;
  pendingPaidInvites: number;
  viewers: number;
  onTrial: boolean;
  trialSeatAllowance: number;
  seatsTotal: number;
  scheduledSeats: number | null;
  scheduledInterval: "month" | "year" | null;
  scheduledChangeAt: string | null;
  /** Complimentary plan: no seat cap (the database's seat_limit reports 1,000,000). */
  unlimited: boolean;
}

/** private.seat_limit's stand-in for "no cap" on the complimentary plan. */
export const UNLIMITED_SEATS = 1_000_000;

export const seatsFree = (usage: SeatUsage) => Math.max(0, usage.limit - usage.used);

/** "Using 3 of 10 seats" (or "trial seats"); complimentary organisations have no cap. */
export const seatSummary = (usage: SeatUsage) =>
  usage.unlimited
    ? `Using ${usage.used} paid seat${usage.used === 1 ? "" : "s"} (unlimited, complimentary)`
    : `Using ${usage.used} of ${usage.limit} ${usage.onTrial ? "trial seats" : "seats"}`;

/** How many paid seats a batch of invitations needs. */
export const paidSeatsNeeded = (roles: AppRole[]) => roles.filter(usesPaidSeat).length;

/** Whether `extra` more paid seats fit. */
export const seatsFit = (usage: SeatUsage, extra: number) => usage.used + extra <= usage.limit;

export function parseSeatUsage(value: Json | null): SeatUsage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, Json | undefined>;
  const num = (key: string) => Number(row[key] ?? 0);
  const interval = row["scheduled_interval"];
  return {
    used: num("used"),
    limit: num("limit"),
    paidMembers: num("paid_members"),
    pendingPaidInvites: num("pending_paid_invites"),
    viewers: num("viewers"),
    onTrial: row["on_trial"] === true && num("limit") < UNLIMITED_SEATS,
    trialSeatAllowance: num("trial_seat_allowance"),
    seatsTotal: num("seats_total"),
    scheduledSeats: row["scheduled_seats"] == null ? null : num("scheduled_seats"),
    scheduledInterval: interval === "month" || interval === "year" ? interval : null,
    scheduledChangeAt:
      typeof row["scheduled_change_at"] === "string" ? row["scheduled_change_at"] : null,
    unlimited: num("limit") >= UNLIMITED_SEATS,
  };
}

// ---------------------------------------------------------------------------------------------
// Errors: the RPCs raise a readable message with a machine code in the hint
// ---------------------------------------------------------------------------------------------

function rpcError(error: PostgrestError, context?: string): ServiceError {
  const base = fromPostgrest(error, context);
  const hint = error.hint && /^[a-z_]+$/.test(error.hint) ? error.hint : undefined;
  const readable = ["P0001", "P0002", "22023", "42501"].includes(error.code) && error.message;
  const kind = error.code === "P0002" ? "not_found" : base.kind;
  const message = readable
    ? context
      ? `${context}: ${error.message}`
      : error.message
    : base.message;
  return new ServiceError(kind, message, {
    code: hint ?? base.code,
    detail: base.detail,
    cause: error,
  });
}

/** Runs a call; errors keep the database's own sentence, with its hint as `code`. */
export async function rpc<T>(
  call: PromiseLike<{ data: T; error: PostgrestError | null }>,
  context?: string,
): Promise<T> {
  const { data, error } = await call;
  if (error) throw rpcError(error, context);
  return data;
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export interface OrgMember {
  profileId: string;
  name: string;
  email: string;
  role: AppRole;
  tier: MemberTier;
  providers: string[];
  joinedAt: string;
  /** Admins only. */
  lastSignInAt: string | null;
}

/** "Email", "Microsoft" or "Email, Microsoft". */
export const signInMethods = (providers: string[]) =>
  providers.length
    ? providers
        .map((provider) =>
          provider === "azure" ? "Microsoft" : provider === "email" ? "Email" : provider,
        )
        .join(", ")
    : "—";

export async function listMembers(orgId: string): Promise<OrgMember[]> {
  const rows = await rpc(
    supabase.rpc("list_organisation_members", { p_organisation_id: orgId }),
    "Loading members",
  );
  return (rows ?? []).map((row) => ({
    profileId: row.profile_id,
    name: row.display_name,
    email: row.email,
    role: row.role,
    tier: (row.tier as MemberTier) ?? tierOfRole(row.role),
    providers: row.providers ?? [],
    joinedAt: row.joined_at,
    lastSignInAt: row.last_sign_in_at,
  }));
}

export async function getSeatUsage(orgId: string): Promise<SeatUsage | null> {
  return parseSeatUsage(
    await rpc(supabase.rpc("get_seat_usage", { p_organisation_id: orgId }), "Loading seats"),
  );
}

export const changeMemberRole = (orgId: string, profileId: string, role: AppRole) =>
  rpc(
    supabase.rpc("change_member_role", {
      p_organisation_id: orgId,
      p_profile_id: profileId,
      p_role: role,
    }),
    "Changing the role",
  );

export const removeMember = (orgId: string, profileId: string) =>
  rpc(
    supabase.rpc("remove_member", { p_organisation_id: orgId, p_profile_id: profileId }),
    "Removing the member",
  );

// ---------------------------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------------------------

export interface Invite {
  id: string;
  email: string;
  role: AppRole;
  createdAt: string;
  expiresAt: string;
  lastSentAt: string | null;
  sendCount: number;
  emailStatus: string | null;
  emailStatusNote: string | null;
  workspaceIds: string[];
}

export type InviteState = "sent" | "delivered" | "not_sent" | "not_delivered" | "expired";

/** What the Members page shows for an open invitation. */
export function inviteState(
  invite: Pick<Invite, "expiresAt" | "lastSentAt" | "emailStatus">,
  now = Date.now(),
): InviteState {
  if (new Date(invite.expiresAt).getTime() <= now) return "expired";
  if (invite.emailStatus === "bounced" || invite.emailStatus === "suppressed")
    return "not_delivered";
  if (!invite.lastSentAt) return "not_sent";
  return invite.emailStatus === "delivered" ? "delivered" : "sent";
}

export const INVITE_STATE_LABELS: Record<InviteState, string> = {
  sent: "Sent",
  delivered: "Delivered",
  not_sent: "Not sent",
  not_delivered: "Not delivered",
  expired: "Expired",
};

/** Open invitations (not accepted or revoked), newest first, with their workspaces. Admins only. */
export async function listInvites(orgId: string): Promise<Invite[]> {
  const [invites, workspaces] = await Promise.all([
    rpc(
      supabase
        .from("organisation_invites")
        .select(
          "id, email, role, created_at, expires_at, last_sent_at, send_count, email_status, email_status_note",
        )
        .eq("organisation_id", orgId)
        .is("accepted_at", null)
        .is("revoked_at", null)
        .order("created_at", { ascending: false }),
      "Loading invitations",
    ),
    rpc(
      supabase
        .from("organisation_invite_workspaces")
        .select("invite_id, workspace_id")
        .eq("organisation_id", orgId),
      "Loading invitations",
    ),
  ]);
  return (invites ?? []).map((row) => ({
    id: row.id,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    lastSentAt: row.last_sent_at,
    sendCount: row.send_count,
    emailStatus: row.email_status,
    emailStatusNote: row.email_status_note,
    workspaceIds: (workspaces ?? [])
      .filter((item) => item.invite_id === row.id)
      .map((item) => item.workspace_id),
  }));
}

export type InviteOutcome =
  "created" | "invalid_email" | "duplicate" | "already_member" | "already_invited";

export interface InviteResult {
  email: string;
  outcome: InviteOutcome;
  inviteId?: string;
  emailStatus?: "sent" | "failed";
  emailError?: string;
}

export const INVITE_OUTCOME_LABELS: Record<InviteOutcome, string> = {
  created: "Invited",
  invalid_email: "Not a valid email address",
  duplicate: "Listed twice",
  already_member: "Already a member",
  already_invited: "Already invited (use Resend invite)",
};

/** Splits pasted text into addresses (commas, semicolons, spaces or new lines). */
export const splitEmails = (text: string) => [
  ...new Set(
    text
      .split(/[\s,;]+/)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean),
  ),
];

export async function sendInvites(
  orgId: string,
  invites: Array<{ email: string; role: AppRole }>,
  workspaceIds: string[],
): Promise<InviteResult[]> {
  const data = await invokeFunction<{ results: InviteResult[] }>(
    "send-invite",
    { action: "create", organisationId: orgId, invites, workspaceIds },
    "Couldn't send the invitations.",
  );
  return data.results;
}

export async function resendInvite(inviteId: string) {
  return invokeFunction<{ inviteId: string; emailStatus: "sent" | "failed"; emailError?: string }>(
    "send-invite",
    { action: "resend", inviteId },
    "Couldn't resend the invitation.",
  );
}

export const revokeInvite = (inviteId: string) =>
  rpc(supabase.rpc("revoke_invite", { p_invite_id: inviteId }), "Revoking the invitation");

export interface InvitePreview {
  status: "valid" | "expired" | "revoked" | "accepted" | "not_found";
  organisationName: string | null;
  role: AppRole | null;
  inviterName: string | null;
  emailHint: string | null;
  /** The invited address in full, while the invitation is open (null before that SQL is applied). */
  email: string | null;
  expiresAt: string | null;
  acceptedByMe: boolean;
  /** null when signed out. */
  emailMatches: boolean | null;
  emailConfirmed: boolean | null;
}

/** The invitation token in a sign-up or sign-in `next` path ("/invite?token=…"), else null. */
export function inviteTokenFromNext(next: string | undefined): string | null {
  if (!next) return null;
  const [path, query = ""] = next.split("?", 2);
  if (path !== "/invite") return null;
  return new URLSearchParams(query).get("token") || null;
}

export async function getInvitePreview(token: string): Promise<InvitePreview> {
  const value = await rpc(supabase.rpc("get_invite_preview", { p_token: token }));
  const row = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<
    string,
    Json | undefined
  >;
  const text = (key: string) => (typeof row[key] === "string" ? (row[key] as string) : null);
  const status = text("status");
  return {
    status:
      status === "valid" || status === "expired" || status === "revoked" || status === "accepted"
        ? status
        : "not_found",
    organisationName: text("organisation_name"),
    role: text("role") as AppRole | null,
    inviterName: text("inviter_name"),
    emailHint: text("email_hint"),
    email: text("email"),
    expiresAt: text("expires_at"),
    acceptedByMe: row["accepted_by_me"] === true,
    emailMatches:
      typeof row["email_matches"] === "boolean" ? (row["email_matches"] as boolean) : null,
    emailConfirmed:
      typeof row["email_confirmed"] === "boolean" ? (row["email_confirmed"] as boolean) : null,
  };
}

/** Accepts as the signed-in user. Errors carry codes: invite_expired, invite_wrong_email, no_seats, … */
export async function acceptInvite(
  token: string,
): Promise<{ organisationId: string; status: "joined" | "already_member" }> {
  const value = await rpc(supabase.rpc("accept_invite", { p_token: token }));
  const row = (value ?? {}) as Record<string, Json | undefined>;
  return {
    organisationId: String(row["organisation_id"] ?? ""),
    status: row["status"] === "already_member" ? "already_member" : "joined",
  };
}

// ---------------------------------------------------------------------------------------------
// Join requests and domains
// ---------------------------------------------------------------------------------------------

export interface JoinDomain {
  id: string;
  kind: "email_domain" | "entra_tenant";
  value: string;
  createdAt: string;
  /** GL-33: many organisations share it (nhs.net and its Microsoft tenant), so it can't be used to join. */
  shared: boolean;
}

export interface JoinSettings {
  enabled: boolean;
  domains: JoinDomain[];
  /** GL-23: members reach the organisation only with Microsoft sign-in from its tenants. */
  microsoftSignInRequired: boolean;
  /** GL-32: workspace admins may invite people to their workspaces and approve requests to join them. */
  teamAdminsAddPeople: boolean;
}

export async function getJoinSettings(orgId: string): Promise<JoinSettings> {
  const [settings, domains, shared] = await Promise.all([
    rpc(
      supabase
        .from("organisation_join_settings")
        .select("requests_enabled, microsoft_signin_required, team_admins_add_people")
        .eq("organisation_id", orgId)
        .maybeSingle(),
      "Loading join settings",
    ),
    rpc(
      supabase
        .from("organisation_join_domains")
        .select("id, kind, value, created_at")
        .eq("organisation_id", orgId)
        .order("created_at"),
      "Loading join settings",
    ),
    // Only adds a note beside an entry, so a failure doesn't stop the settings opening.
    rpc(supabase.rpc("shared_join_domain_ids", { p_organisation_id: orgId })).catch(() => []),
  ]);
  const sharedIds = new Set(shared ?? []);
  return {
    enabled: settings?.requests_enabled ?? false,
    microsoftSignInRequired: settings?.microsoft_signin_required ?? false,
    teamAdminsAddPeople: settings?.team_admins_add_people ?? false,
    domains: (domains ?? []).map((row) => ({
      id: row.id,
      kind: row.kind === "entra_tenant" ? "entra_tenant" : "email_domain",
      value: row.value,
      createdAt: row.created_at,
      shared: sharedIds.has(row.id),
    })),
  };
}

export const setJoinRequestsEnabled = (orgId: string, enabled: boolean) =>
  rpc(
    supabase.rpc("set_join_requests_enabled", { p_organisation_id: orgId, p_enabled: enabled }),
    "Saving the join setting",
  );

/** GL-32: let workspace (team) admins invite people and approve requests for their workspaces. */
export const setTeamAdminsAddPeople = (orgId: string, enabled: boolean) =>
  rpc(
    supabase.rpc("set_team_admins_add_people", { p_organisation_id: orgId, p_enabled: enabled }),
    "Saving the team admin setting",
  );

/** GL-32: workspaces the signed-in person can add people to as their admin (empty when none). */
export async function listMyTeamAdminWorkspaces(orgId: string): Promise<string[]> {
  return (
    (await rpc(
      supabase.rpc("my_team_admin_workspaces", { p_organisation_id: orgId }),
      "Loading your teams",
    )) ?? []
  );
}

export const addJoinDomain = (orgId: string, kind: JoinDomain["kind"]) =>
  rpc(
    supabase.rpc("add_join_domain", { p_organisation_id: orgId, p_kind: kind }),
    "Adding the domain",
  );

export const removeJoinDomain = (domainId: string) =>
  rpc(supabase.rpc("remove_join_domain", { p_domain_id: domainId }), "Removing the domain");

/**
 * GL-23: switch "Require Microsoft sign-in" on or off (admins). The database refuses to switch
 * it on without a Microsoft organisation (hint entra_tenant_missing) or from a session that
 * isn't Microsoft sign-in from one (microsoft_session_needed), and refuses either change from a
 * session that doesn't meet the rule once it is on.
 */
export const setMicrosoftSignInRequired = (orgId: string, required: boolean) =>
  rpc(
    supabase.rpc("set_microsoft_signin_required", {
      p_organisation_id: orgId,
      p_required: required,
    }),
    "Saving the sign-in setting",
  );

export interface JoinRequest {
  id: string;
  profileId: string;
  name: string;
  email: string;
  matchedBy: "email_domain" | "entra_tenant";
  /** GL-35: found the organisation in the NHS directory, so the address doesn't show where they work. */
  viaNhsDirectory: boolean;
  message: string | null;
  createdAt: string;
  /** GL-32: the existing workspace they asked to join, if any (null if it was deleted since). */
  workspaceId: string | null;
  workspaceName: string | null;
  /** GL-32: the new workspace they asked for, if any. */
  newWorkspaceName: string | null;
}

/** Pending requests to join (admins). */
export async function listJoinRequests(orgId: string): Promise<JoinRequest[]> {
  const rows = await rpc(
    supabase
      .from("organisation_join_requests")
      .select(
        "id, profile_id, email, matched_by, nhs_key, message, created_at, workspace_id, new_workspace_name",
      )
      .eq("organisation_id", orgId)
      .eq("status", "pending")
      .order("created_at"),
    "Loading join requests",
  );
  const ids = (rows ?? []).map((row) => row.profile_id);
  const workspaceIds = [
    ...new Set((rows ?? []).flatMap((row) => (row.workspace_id ? [row.workspace_id] : []))),
  ];
  const [profiles, workspaces] = await Promise.all([
    ids.length
      ? rpc(
          supabase.from("profiles").select("id, display_name").in("id", ids),
          "Loading join requests",
        )
      : [],
    workspaceIds.length
      ? rpc(
          supabase.from("workspaces").select("id, name").in("id", workspaceIds),
          "Loading join requests",
        )
      : [],
  ]);
  return (rows ?? []).map((row) => ({
    id: row.id,
    profileId: row.profile_id,
    name: profiles?.find((profile) => profile.id === row.profile_id)?.display_name ?? row.email,
    email: row.email,
    matchedBy: row.matched_by === "entra_tenant" ? "entra_tenant" : "email_domain",
    viaNhsDirectory: row.nhs_key !== null,
    message: row.message,
    createdAt: row.created_at,
    workspaceId: row.workspace_id,
    workspaceName: workspaces?.find((workspace) => workspace.id === row.workspace_id)?.name ?? null,
    newWorkspaceName: row.new_workspace_name,
  }));
}

/**
 * GL-32: emails the person that they've been approved (best effort: the approval already stands,
 * and the waiting page lets them in either way). The edge function sends it at most once.
 */
const notifyApproved = (requestId: string) =>
  invokeFunction("notify-join-approved", { requestId }, "Couldn't email the person.").catch(
    () => undefined,
  );

export async function decideJoinRequest(
  requestId: string,
  decision: { approve: true; role: AppRole; workspaceIds: string[] } | { approve: false },
) {
  await rpc(
    supabase.rpc("decide_join_request", {
      p_request_id: requestId,
      p_approve: decision.approve,
      ...(decision.approve
        ? { p_role: decision.role, p_workspace_ids: decision.workspaceIds }
        : {}),
    }),
    decision.approve ? "Approving the request" : "Declining the request",
  );
  if (decision.approve) await notifyApproved(requestId);
}

/**
 * GL-32: approves a request by creating a new workspace (by default the name they asked for). The
 * person joins the organisation with `role` and manages the new workspace; `workspaceIds` adds them
 * to other workspaces with `role` too. Returns the new workspace's id.
 */
export async function approveJoinRequestNewWorkspace(
  requestId: string,
  input: { role: AppRole; workspaceName: string; workspaceIds: string[] },
) {
  const workspaceId = await rpc(
    supabase.rpc("approve_join_request_new_workspace", {
      p_request_id: requestId,
      p_role: input.role,
      p_workspace_name: input.workspaceName,
      p_workspace_ids: input.workspaceIds,
    }),
    "Approving the request",
  );
  await notifyApproved(requestId);
  return workspaceId;
}

export interface JoinableOrganisation {
  organisationId: string;
  name: string;
  matchedBy: "email_domain" | "entra_tenant";
  requestStatus: "pending" | "approved" | "declined" | "withdrawn" | null;
  requestedAt: string | null;
}

/** Organisations the signed-in user may ask to join (their email domain or Microsoft tenant). */
export async function findJoinableOrganisations(): Promise<JoinableOrganisation[]> {
  const rows = await rpc(
    supabase.rpc("find_joinable_organisations"),
    "Looking for your organisation",
  );
  return (rows ?? []).map((row) => ({
    organisationId: row.organisation_id,
    name: row.organisation_name,
    matchedBy: row.matched_by === "entra_tenant" ? "entra_tenant" : "email_domain",
    requestStatus: (row.request_status as JoinableOrganisation["requestStatus"]) ?? null,
    requestedAt: row.requested_at,
  }));
}

/** GL-32: the roles a team admin can give (the database refuses anything higher). */
export const TEAM_ADMIN_ROLES: AppRole[] = ["viewer", "contributor", "manager"];

export interface JoinableWorkspace {
  id: string;
  name: string;
  description: string | null;
}

/** GL-32: the active workspaces of an organisation the signed-in user may ask to join. */
export async function listJoinableWorkspaces(orgId: string): Promise<JoinableWorkspace[]> {
  const rows = await rpc(
    supabase.rpc("joinable_workspaces", { p_organisation_id: orgId }),
    "Loading the organisation's workspaces",
  );
  return (rows ?? []).map((row) => ({
    id: row.workspace_id,
    name: row.name,
    description: row.description || null,
  }));
}

/** GL-32: which workspace a request is for: an existing one, a new one, or none (the admin picks). */
export type JoinTeamChoice =
  { kind: "existing"; workspaceId: string } | { kind: "new"; name: string } | { kind: "none" };

/** Sends the request, then asks notify-join-request to email the admins (best effort). */
export async function requestToJoin(
  orgId: string,
  message: string,
  team: JoinTeamChoice = { kind: "none" },
) {
  const requestId = await rpc(
    supabase.rpc("request_to_join_team", {
      p_organisation_id: orgId,
      ...(message.trim() ? { p_message: message.trim() } : {}),
      ...(team.kind === "existing" ? { p_workspace_id: team.workspaceId } : {}),
      ...(team.kind === "new" ? { p_new_workspace_name: team.name.trim() } : {}),
    }),
    "Sending your request",
  );
  await notifyRequested(requestId);
  return requestId;
}

/** Emails the admins about a new request (best effort: they also see it on the Members page). */
export const notifyRequested = (requestId: string | null) =>
  invokeFunction("notify-join-request", { requestId }, "Couldn't notify the admins.").catch(
    () => undefined,
  );

/** The signed-in user's latest pending request to an organisation, for withdrawing it. */
export async function myPendingJoinRequest(orgId: string, userId: string): Promise<string | null> {
  return (await myPendingJoinRequestDetails(orgId, userId))?.id ?? null;
}

/** GL-32: the signed-in user's pending request, with the team they asked for. */
export async function myPendingJoinRequestDetails(
  orgId: string,
  userId: string,
): Promise<{ id: string; workspaceId: string | null; newWorkspaceName: string | null } | null> {
  const row = await rpc(
    supabase
      .from("organisation_join_requests")
      .select("id, workspace_id, new_workspace_name")
      .eq("organisation_id", orgId)
      .eq("profile_id", userId)
      .eq("status", "pending")
      .maybeSingle(),
  );
  return row
    ? { id: row.id, workspaceId: row.workspace_id, newWorkspaceName: row.new_workspace_name }
    : null;
}

export const withdrawJoinRequest = (requestId: string) =>
  rpc(
    supabase.rpc("withdraw_join_request", { p_request_id: requestId }),
    "Withdrawing your request",
  );

// ---------------------------------------------------------------------------------------------
// Seat and plan changes (manage-subscription)
// ---------------------------------------------------------------------------------------------

export type SeatPreview =
  | { direction: "decrease"; currentSeats: number; newSeats: number; effectiveAt: string }
  | {
      direction: "increase";
      currentSeats: number;
      newSeats: number;
      prorationDate: number;
      currency: string;
      /** Minor units (pence). */
      amountExclVat: number;
      vat: number;
      totalNow: number;
      trialing: boolean;
      dropsScheduledReduction: boolean;
    };

const manage = <T>(
  orgId: string,
  action: string,
  extra: Record<string, unknown>,
  fallback: string,
) =>
  invokeFunction<T>("manage-subscription", { organisationId: orgId, action, ...extra }, fallback);

export const previewSeats = (orgId: string, seats: number) =>
  manage<SeatPreview>(orgId, "preview", { seats }, "Couldn't work out the cost.");

/** Throws FunctionCallError code "requires_action" (body.hostedInvoiceUrl) when the bank wants 3D Secure. */
export const addSeats = (orgId: string, seats: number, prorationDate: number) =>
  manage<{ seats: number; applied: true }>(
    orgId,
    "add_seats",
    { seats, prorationDate },
    "Couldn't add the seats.",
  );

export const scheduleSeatReduction = (orgId: string, seats: number) =>
  manage<{ seats: number; effectiveAt: string }>(
    orgId,
    "schedule_reduction",
    { seats },
    "Couldn't schedule the change.",
  );

export const scheduleIntervalSwitch = (orgId: string, interval: "month" | "year") =>
  manage<{ interval: string; effectiveAt: string }>(
    orgId,
    "schedule_interval_switch",
    { interval },
    "Couldn't schedule the change.",
  );

export const cancelScheduledChange = (orgId: string) =>
  manage<{ cancelled: true }>(
    orgId,
    "cancel_scheduled_change",
    {},
    "Couldn't cancel the scheduled change.",
  );

/** £12.34 from pence. */
export const formatMinor = (amount: number, currency = "gbp") =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(
    amount / 100,
  );
