// Sign-in and session rules (GL-23, GL-24, GL-28) and sign-in history (GL-29). The rules live in
// organisation_join_settings and are enforced in the database (private.org_access_problem); this
// module reads and changes them through RPCs, and holds the pure helpers the app's idle timer and
// expiry notice use. See docs/auth-setup.md § Sign-in and session rules.
import { supabase } from "@/integrations/supabase/client";
import { toCsv } from "@/lib/csv";
import { fromPostgrest, unwrap } from "./service-error";

/** Why a session can't open an organisation (the database's hint for each). */
export type AccessBlockReason =
  "microsoft_signin_required" | "two_step_required" | "session_expired";

const REASONS: readonly AccessBlockReason[] = [
  "microsoft_signin_required",
  "two_step_required",
  "session_expired",
];
export const isAccessBlockReason = (value: unknown): value is AccessBlockReason =>
  typeof value === "string" && (REASONS as readonly string[]).includes(value);

/** An organisation the user belongs to that this session can't open, and why. */
export interface AccessBlock {
  organisationId: string;
  name: string;
  reason: AccessBlockReason;
}

/** Defaults offered when an admin switches a rule on (decided 07/12/2026). */
export const DEFAULT_SESSION_MAX_HOURS = 12;
export const DEFAULT_SESSION_IDLE_MINUTES = 60;
export const SESSION_MAX_HOURS_RANGE = { min: 1, max: 168 } as const;
export const SESSION_IDLE_MINUTES_RANGE = { min: 5, max: 1440 } as const;

/** Organisations this session can't open (empty when it can open all of them). */
export async function listAccessBlocks(): Promise<AccessBlock[]> {
  const rows = unwrap(await supabase.rpc("my_access_blocks"), "Checking your organisations");
  return rows
    .filter((row) => isAccessBlockReason(row.reason))
    .map((row) => ({
      organisationId: row.organisation_id,
      name: row.organisation_name,
      reason: row.reason as AccessBlockReason,
    }));
}

export interface SessionSettings {
  /** Sign in again after this many hours; null = no limit. */
  maxHours: number | null;
  /** Sign out after this many minutes without activity; null = off. */
  idleMinutes: number | null;
  twoStepRequired: boolean;
  microsoftSignInRequired: boolean;
  /** When the current sign-in session started (null if the database can't find it). */
  sessionStartedAt: string | null;
}

const NO_RULES: SessionSettings = {
  maxHours: null,
  idleMinutes: null,
  twoStepRequired: false,
  microsoftSignInRequired: false,
  sessionStartedAt: null,
};

export async function getSessionSettings(orgId: string): Promise<SessionSettings> {
  const rows = unwrap(
    await supabase.rpc("org_session_settings", { p_organisation_id: orgId }),
    "Loading sign-in settings",
  );
  const row = rows[0];
  if (!row) return NO_RULES;
  return {
    maxHours: row.session_max_hours ?? null,
    idleMinutes: row.session_idle_minutes ?? null,
    twoStepRequired: !!row.two_step_required,
    microsoftSignInRequired: !!row.microsoft_signin_required,
    sessionStartedAt: row.session_started_at ?? null,
  };
}

async function rpcVoid(
  call: PromiseLike<{ error: Parameters<typeof fromPostgrest>[0] | null }>,
  context: string,
) {
  const { error } = await call;
  if (error) throw fromPostgrest(error, context);
}

/** Admins: sign in again after N hours, and sign out after N idle minutes (null = off). */
export const setSessionRules = (
  orgId: string,
  maxHours: number | null,
  idleMinutes: number | null,
) =>
  rpcVoid(
    supabase.rpc("set_session_rules", {
      p_organisation_id: orgId,
      // The generated types mark these as numbers; null switches a rule off.
      p_max_hours: maxHours as number,
      p_idle_minutes: idleMinutes as number,
    }),
    "Saving the session rules",
  );

/** Admins: require an authenticator-app code for password sign-ins. */
export const setTwoStepRequired = (orgId: string, required: boolean) =>
  rpcVoid(
    supabase.rpc("set_two_step_required", { p_organisation_id: orgId, p_required: required }),
    "Saving the two-step setting",
  );

export interface MemberSecurity {
  twoStepEnabled: boolean;
  lastSignInAt: string | null;
  lastSignInMethod: string | null;
}

/** Admins: two-step status and last sign-in per member, keyed by profile id. */
export async function getMemberSecurity(orgId: string): Promise<Map<string, MemberSecurity>> {
  const rows = unwrap(
    await supabase.rpc("org_member_security", { p_organisation_id: orgId }),
    "Loading members' sign-in details",
  );
  return new Map(
    rows.map((row) => [
      row.profile_id,
      {
        twoStepEnabled: !!row.two_step_enabled,
        lastSignInAt: row.last_sign_in_at ?? null,
        lastSignInMethod: row.last_sign_in_method ?? null,
      },
    ]),
  );
}

export interface SignInEvent {
  occurredAt: string;
  profileId: string;
  name: string;
  event: "signed_in" | "step_up" | "session_ended";
  method: string | null;
  ip: string | null;
  userAgent: string | null;
}

/** Admins: sign-in history of current members, newest first (at most 5,000). */
export async function listSignInEvents(
  orgId: string,
  from: string,
  to: string,
): Promise<SignInEvent[]> {
  const rows = unwrap(
    await supabase.rpc("org_sign_in_events", {
      p_organisation_id: orgId,
      p_from: from,
      p_to: to,
    }),
    "Loading sign-in history",
  );
  return rows.map((row) => ({
    occurredAt: row.occurred_at,
    profileId: row.profile_id,
    name: row.display_name,
    event: row.event as SignInEvent["event"],
    method: row.method ?? null,
    ip: row.ip ?? null,
    userAgent: row.user_agent ?? null,
  }));
}

// ---------------------------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------------------------

/** How a sign-in method reads to people. */
export function signInMethodLabel(method: string | null | undefined): string {
  switch (method) {
    case "oauth":
      return "Microsoft";
    case "password":
      return "Password";
    case "totp":
    case "mfa/totp":
      return "Authenticator code";
    case "recovery":
      return "Password reset link";
    case "otp":
    case "magiclink":
      return "Email link";
    case null:
    case undefined:
    case "":
      return "—";
    default:
      return method;
  }
}

export function signInEventLabel(event: SignInEvent["event"]): string {
  return event === "signed_in"
    ? "Signed in"
    : event === "step_up"
      ? "Two-step code entered"
      : "Session ended";
}

/** A short browser description from a user agent ("Edge on Windows"). */
export function describeUserAgent(agent: string | null | undefined): string {
  if (!agent) return "—";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /OPR\//.test(agent)
      ? "Opera"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Firefox\//.test(agent)
          ? "Firefox"
          : /Safari\//.test(agent)
            ? "Safari"
            : null;
  const os = /Windows/.test(agent)
    ? "Windows"
    : /iPhone|iPad/.test(agent)
      ? "iOS"
      : /Mac OS X/.test(agent)
        ? "macOS"
        : /Android/.test(agent)
          ? "Android"
          : /Linux/.test(agent)
            ? "Linux"
            : null;
  if (browser && os) return `${browser} on ${os}`;
  return browser ?? os ?? "Other";
}

export function signInEventsCsv(events: readonly SignInEvent[]): string {
  return toCsv(
    ["Time (UTC)", "Person", "Event", "Method", "IP address", "Browser"],
    events.map((event) => [
      event.occurredAt,
      event.name,
      signInEventLabel(event.event),
      signInMethodLabel(event.method),
      event.ip,
      event.userAgent,
    ]),
  );
}

/** When the sign-in expires under the organisation's limit (ms since epoch), or null. */
export function sessionExpiresAt(settings: Pick<SessionSettings, "maxHours" | "sessionStartedAt">) {
  if (!settings.maxHours || !settings.sessionStartedAt) return null;
  const started = Date.parse(settings.sessionStartedAt);
  return Number.isNaN(started) ? null : started + settings.maxHours * 3_600_000;
}

/**
 * The idle timer's state at `now`: how long until the warning and until sign-out. The warning
 * shows one minute before (or at half the limit, for very short limits).
 */
export function idleState(idleMinutes: number, lastActivity: number, now: number) {
  const limit = idleMinutes * 60_000;
  const warnBefore = Math.min(60_000, limit / 2);
  const signOutIn = lastActivity + limit - now;
  return {
    signOutIn,
    warnIn: signOutIn - warnBefore,
    warning: signOutIn <= warnBefore && signOutIn > 0,
    expired: signOutIn <= 0,
  };
}

/** A whole number within a range, or null for blank / out-of-range input. */
export function parseRuleValue(text: string, range: { min: number; max: number }): number | null {
  if (!/^\s*\d+\s*$/.test(text)) return null;
  const value = Number(text);
  return value >= range.min && value <= range.max ? value : null;
}

/** Members-list filters (GL-29). */
export type MemberFilter = "all" | "password_only" | "inactive_90";
export const MEMBER_FILTERS: ReadonlyArray<{ value: MemberFilter; label: string }> = [
  { value: "all", label: "Everyone" },
  { value: "password_only", label: "Password only (no Microsoft)" },
  { value: "inactive_90", label: "Not signed in for 90 days" },
];

/** Keeps the members that match a filter. Providers are Supabase's ("email", "azure"). */
export function filterMembers<T extends { providers: string[]; lastSignInAt: string | null }>(
  members: readonly T[],
  filter: MemberFilter,
  now: number,
): T[] {
  if (filter === "password_only")
    return members.filter(
      (member) => member.providers.includes("email") && !member.providers.includes("azure"),
    );
  if (filter === "inactive_90") {
    const cutoff = now - 90 * 86_400_000;
    return members.filter(
      (member) => !member.lastSignInAt || Date.parse(member.lastSignInAt) < cutoff,
    );
  }
  return [...members];
}

const BLOCK_ORDER: readonly AccessBlockReason[] = [
  "microsoft_signin_required",
  "two_step_required",
  "session_expired",
];

/** The blocked screen's title: the first reason that applies, in BLOCK_ORDER. */
export function accessBlockedTitle(blocks: readonly AccessBlock[]) {
  const reason = BLOCK_ORDER.find((item) => blocks.some((block) => block.reason === item));
  return reason === "microsoft_signin_required"
    ? "Sign in with Microsoft"
    : reason === "two_step_required"
      ? "Two-step verification"
      : "Sign in again";
}
