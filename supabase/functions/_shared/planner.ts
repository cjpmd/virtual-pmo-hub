// Planner import: the pure parts of the planner-sync edge function, unit-tested in planner.test.ts.
// Microsoft sign-in (authorisation code + PKCE, delegated permissions), refresh-token encryption
// (AES-GCM with the PLANNER_TOKEN_KEY secret, so the database only holds ciphertext), and turning
// Graph's plan, buckets, tasks and users into the payload planner_apply_sync takes.
// Only Web Crypto and fetch-free code here, so it runs in Deno and in Vitest.

/** Delegated scopes. Tasks.Read and User.ReadBasic.All don't need admin consent by default. */
export const PLANNER_SCOPES = ["offline_access", "openid", "profile", "email", "Tasks.Read", "User.ReadBasic.All"];
export const GRAPH = "https://graph.microsoft.com/v1.0";
/** Microsoft's preview API: only for the personal (roster) plan list, which v1.0 doesn't have. */
export const GRAPH_BETA = "https://graph.microsoft.com/beta";
/**
 * Graph v1.0 reports newer enum values (a plan container's "roster", "user", "teamsChannel",
 * "project", …) as "unknownFutureValue" unless asked for them with this header, which hid every
 * Basic plan that isn't a group plan. Sent on every Graph request.
 */
export const GRAPH_HEADERS = { Prefer: "include-unknown-enum-members" } as const;
/** Work and school accounts only: Planner isn't available to personal Microsoft accounts. */
export const AUTHORITY = "https://login.microsoftonline.com/organizations/oauth2/v2.0";

const enc = new TextEncoder();

export function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const b64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomToken(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(value: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value))));
}

/** PKCE S256: the challenge for a verifier. */
export const pkceChallenge = (verifier: string) => sha256(verifier);

export function authorizeUrl(opts: { clientId: string; redirectUri: string; state: string; challenge: string }) {
  const params = new URLSearchParams({
    client_id: opts.clientId,
    response_type: "code",
    redirect_uri: opts.redirectUri,
    response_mode: "query",
    scope: PLANNER_SCOPES.join(" "),
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${AUTHORITY}/authorize?${params}`;
}

/** Body for the token endpoint: exchanging a code, or refreshing. */
export function tokenRequestBody(
  opts: { clientId: string; clientSecret: string } & (
    | { code: string; redirectUri: string; verifier: string }
    | { refreshToken: string }
  ),
): URLSearchParams {
  const body = new URLSearchParams({
    client_id: opts.clientId,
    client_secret: opts.clientSecret,
    scope: PLANNER_SCOPES.join(" "),
  });
  if ("code" in opts) {
    body.set("grant_type", "authorization_code");
    body.set("code", opts.code);
    body.set("redirect_uri", opts.redirectUri);
    body.set("code_verifier", opts.verifier);
  } else {
    body.set("grant_type", "refresh_token");
    body.set("refresh_token", opts.refreshToken);
  }
  return body;
}

/**
 * Token endpoint errors that mean the person must sign in again (revoked, password changed, consent
 * withdrawn, account disabled). Anything else is treated as temporary.
 */
export function needsReconnect(error: string | undefined, description = ""): boolean {
  if (error === "invalid_grant" || error === "interaction_required" || error === "consent_required") return true;
  return /AADSTS(50173|50076|50079|65001|700082|50057|70043|7000222)/.test(description);
}

/**
 * The claims Planner import uses from the id token. The token came straight from Microsoft's token
 * endpoint over TLS in the same request, so its signature isn't checked again here.
 */
export function idTokenClaims(idToken: string): { tid: string; oid: string; username: string | null; name: string | null } | null {
  const part = idToken.split(".")[1];
  if (!part) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(fromBase64(part)));
    if (typeof p.tid !== "string" || typeof p.oid !== "string") return null;
    return {
      tid: p.tid,
      oid: p.oid,
      username: typeof p.preferred_username === "string" ? p.preferred_username : (typeof p.email === "string" ? p.email : null),
      name: typeof p.name === "string" ? p.name : null,
    };
  } catch {
    return null;
  }
}

// --- refresh-token encryption ----------------------------------------------------------------------

async function aesKey(secret: string): Promise<CryptoKey> {
  const raw = fromBase64(secret.trim());
  if (raw.length !== 32) throw new Error("PLANNER_TOKEN_KEY must be 32 bytes, base64");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** "v1.<iv>.<ciphertext>", both base64url. */
export async function encryptToken(secret: string, token: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(secret), enc.encode(token));
  return `v1.${base64url(iv)}.${base64url(new Uint8Array(data))}`;
}

export async function decryptToken(secret: string, value: string): Promise<string> {
  const [version, iv, data] = value.split(".");
  if (version !== "v1" || !iv || !data) throw new Error("Unknown token format");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, await aesKey(secret), fromBase64(data));
  return new TextDecoder().decode(plain);
}

// --- Graph → planner_apply_sync payload --------------------------------------------------------------

export type GraphBucket = { id: string; name?: string; orderHint?: string };
export type GraphTask = {
  id: string;
  "@odata.etag"?: string;
  title?: string;
  bucketId?: string | null;
  percentComplete?: number;
  priority?: number;
  startDateTime?: string | null;
  dueDateTime?: string | null;
  orderHint?: string;
  assignments?: Record<string, unknown>;
};

/**
 * Planner's orderHint sorts by ordinal string comparison (it isn't locale text). Ties by id so the
 * result is stable.
 */
export function byOrderHint<T extends { id: string; orderHint?: string }>(items: T[]): T[] {
  const key = (x: T) => x.orderHint ?? "";
  return [...items].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** A Graph date-time as the calendar date in the given time zone (Planner stores UTC instants). */
export function toLocalDate(value: string | null | undefined, timeZone = "Europe/London"): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export type SyncBucket = { id: string; name: string; order: number };
export type SyncTask = {
  id: string;
  etag: string | null;
  title: string;
  bucket_id: string | null;
  percent: number;
  priority: number;
  start: string | null;
  due: string | null;
  order: number;
  assignees: string[];
};

export function mapBuckets(buckets: GraphBucket[]): SyncBucket[] {
  return byOrderHint(buckets).map((b, i) => ({ id: b.id, name: (b.name ?? "").trim() || "Bucket", order: i }));
}

export function mapTasks(tasks: GraphTask[], timeZone = "Europe/London"): SyncTask[] {
  return byOrderHint(tasks).map((t, i) => ({
    id: t.id,
    etag: t["@odata.etag"] ?? null,
    title: (t.title ?? "").trim() || "Untitled task",
    bucket_id: t.bucketId ?? null,
    percent: Math.max(0, Math.min(100, Math.round(t.percentComplete ?? 0))),
    priority: Number.isFinite(t.priority) ? Math.max(0, Math.min(10, Math.round(t.priority as number))) : 5,
    start: toLocalDate(t.startDateTime, timeZone),
    due: toLocalDate(t.dueDateTime, timeZone),
    order: i + 1,
    assignees: Object.keys(t.assignments ?? {}).sort(),
  }));
}

/** Every distinct assignee id, for the user lookup. */
export const assigneeIds = (tasks: SyncTask[]) => [...new Set(tasks.flatMap((t) => t.assignees))].sort();

/** Graph $batch takes at most 20 requests. */
export function chunk<T>(items: T[], size = 20): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** A user's address for matching ORMO people: mail, else the sign-in name (UPN). */
export function userEmail(user: { mail?: string | null; userPrincipalName?: string | null } | null | undefined): string | null {
  const value = (user?.mail || user?.userPrincipalName || "").trim().toLowerCase();
  return value.includes("@") && !value.includes("#ext#") ? value : null;
}

export type GraphUser = { mail?: string | null; userPrincipalName?: string | null; displayName?: string | null };
export type PlannerUser = { email: string; name: string | null };

/**
 * What planner_apply_sync needs about an assignee: the address to match ORMO people on and the
 * name to give a new person. Null when there's no usable address (guests, accounts without mail).
 */
export function plannerUser(user: GraphUser | null | undefined): PlannerUser | null {
  const email = userEmail(user);
  if (!email) return null;
  const name = (user?.displayName ?? "").trim();
  return { email, name: name ? name.slice(0, 200) : null };
}

/** Only redirect back to the app's own origins (and the callback path). */
export function allowedRedirect(redirectUri: string | undefined, allowedOrigins: string[]): string | null {
  if (!redirectUri) return null;
  try {
    const url = new URL(redirectUri);
    if (url.username || url.password || url.search || url.hash) return null;
    if (!allowedOrigins.some((o) => new URL(o).origin === url.origin)) return null;
    return url.pathname === "/connect-microsoft/callback" ? url.toString() : null;
  } catch {
    return null;
  }
}

export type GraphPlan = { id: string; title?: string; container?: { containerId?: string; type?: string } | null; owner?: string };
/**
 * Planner Basic plan containers: a Microsoft 365 group or Team, a roster, a person (personal plans
 * made in the new Planner without a group) and a Teams channel. Left out: "project" (Planner
 * Premium) and plans that live in a Loop or OneDrive file or inside a task ("driveItem",
 * "plannerTask"), which this import can't read reliably. No container at all: an older group plan.
 */
export const BASIC_PLAN_CONTAINERS = new Set(["group", "roster", "user", "teamsChannel"]);

/** Only a group's id is kept as the plan's group (rosters, people and channels have none). */
export function mapPlans(plans: GraphPlan[]) {
  const seen = new Set<string>();
  return plans
    .filter((p) => !p.container?.type || BASIC_PLAN_CONTAINERS.has(p.container.type))
    .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
    .map((p) => ({
      id: p.id,
      title: (p.title ?? "").trim() || "Untitled plan",
      groupId: !p.container?.type || p.container.type === "group" ? (p.container?.containerId ?? p.owner ?? null) : null,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "en-GB"));
}
