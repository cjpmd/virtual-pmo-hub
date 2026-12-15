// Planner import (one-way). Connects a person's Microsoft account (delegated, work accounts only),
// lists their Planner Basic plans, links a plan to an ORMO project and pulls its buckets, tasks and
// assignees into the project. Nothing is written to Microsoft.
//
// Actions (POST body { action, ... }):
//   authorize { redirectUri }        signed in: returns the Microsoft sign-in URL (state + PKCE)
//   callback  { code, state }        signed in: exchanges the code, stores the encrypted refresh token
//   plans                            signed in: the caller's Planner plans
//   link      { projectId, planId }  signed in, can edit the project: links and runs the first sync
//   sync      { projectId }          signed in, can edit the project: syncs now
//   scheduled                        service role (pg_cron through private.run_planner_sync): syncs
//                                    plans not synced for 10 minutes, oldest first, within ~100 s
// Deployed with verify_jwt = true (the scheduled call carries the Vault service-role key).
// Secrets: PLANNER_CLIENT_ID, PLANNER_CLIENT_SECRET (Entra app, delegated Tasks.Read and
// User.ReadBasic.All), PLANNER_TOKEN_KEY (32 random bytes, base64), APP_URL, optional
// PLANNER_ALLOWED_ORIGINS (comma-separated; default APP_URL) and PLANNER_TIME_ZONE (default
// Europe/London). SUPABASE_* are provided by the platform.
import { APP_URL, UUID, adminClient, dbErrorResponse, json, requireWritable, serve, signedIn } from "../_shared/http.ts";
import { isServiceRoleRequest } from "../_shared/service-role.ts";
import {
  AUTHORITY,
  GRAPH,
  GRAPH_BETA,
  GRAPH_HEADERS,
  allowedRedirect,
  assigneeIds,
  authorizeUrl,
  chunk,
  decryptToken,
  encryptToken,
  idTokenClaims,
  mapBuckets,
  mapPlans,
  mapTasks,
  needsReconnect,
  pkceChallenge,
  randomToken,
  sha256,
  plannerUser,
  tokenRequestBody,
  type GraphBucket,
  type GraphPlan,
  type GraphTask,
  type GraphUser,
  type PlannerUser,
} from "../_shared/planner.ts";

const CLIENT_ID = Deno.env.get("PLANNER_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("PLANNER_CLIENT_SECRET") ?? "";
const TOKEN_KEY = Deno.env.get("PLANNER_TOKEN_KEY") ?? "";
const TIME_ZONE = Deno.env.get("PLANNER_TIME_ZONE") ?? "Europe/London";
const ALLOWED_ORIGINS = (Deno.env.get("PLANNER_ALLOWED_ORIGINS") ?? APP_URL)
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

class GraphError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
class ReconnectError extends Error {}

type Admin = ReturnType<typeof adminClient>;

// --- Microsoft tokens ------------------------------------------------------------------------------

async function tokenEndpoint(body: URLSearchParams) {
  const res = await fetch(`${AUTHORITY}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data: data as Record<string, string> };
}

/** A Graph access token for a person, rotating their stored refresh token. */
async function accessTokenFor(admin: Admin, profileId: string): Promise<string> {
  const { data, error } = await admin.rpc("planner_account_token", { p_profile: profileId });
  if (error) throw error;
  const row = data as { token_enc: string } | null;
  if (!row?.token_enc) throw new ReconnectError("Microsoft account not connected.");
  const refreshToken = await decryptToken(TOKEN_KEY, row.token_enc);
  const { ok, data: token } = await tokenEndpoint(
    tokenRequestBody({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, refreshToken }),
  );
  if (!ok || !token.access_token) {
    if (needsReconnect(token.error, token.error_description)) {
      const message = "Microsoft sign-in expired or was revoked. Connect your Microsoft account again.";
      await admin.rpc("planner_account_update", { p_profile: profileId, p_token_enc: null, p_error: message });
      throw new ReconnectError(message);
    }
    throw new Error(`Microsoft token endpoint: ${token.error ?? "error"}`);
  }
  if (token.refresh_token && token.refresh_token !== refreshToken) {
    await admin.rpc("planner_account_update", {
      p_profile: profileId,
      p_token_enc: await encryptToken(TOKEN_KEY, token.refresh_token),
      p_error: null,
    });
  }
  return token.access_token;
}

// --- Graph -----------------------------------------------------------------------------------------

async function graph<T>(accessToken: string, path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const res = await fetch(path.startsWith("http") ? path : `${GRAPH}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...GRAPH_HEADERS,
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 429 || res.status === 503) {
    const wait = Math.min(Number(res.headers.get("Retry-After") ?? "5") || 5, 20);
    if (!retried) {
      await new Promise((r) => setTimeout(r, wait * 1000));
      return graph(accessToken, path, init, true);
    }
    throw new GraphError(429, "Microsoft is limiting requests. ORMO will try again shortly.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new GraphError(res.status, body?.error?.message ?? `Microsoft Graph returned ${res.status}`);
  }
  return (await res.json()) as T;
}

async function graphAll<T>(accessToken: string, path: string): Promise<T[]> {
  const out: T[] = [];
  let next: string | undefined = path;
  for (let page = 0; next && page < 100; page++) {
    const data: { value: T[]; "@odata.nextLink"?: string } = await graph(accessToken, next);
    out.push(...(data.value ?? []));
    next = data["@odata.nextLink"];
  }
  return out;
}

/** Email and name of Graph users, 20 per $batch request. Unknown or hidden users are left out. */
async function plannerUsers(accessToken: string, ids: string[]): Promise<Record<string, PlannerUser>> {
  const result: Record<string, PlannerUser> = {};
  for (const group of chunk(ids)) {
    const data = await graph<{ responses: { id: string; status: number; body?: GraphUser }[] }>(
      accessToken,
      "/$batch",
      {
        method: "POST",
        body: JSON.stringify({
          requests: group.map((id, i) => ({
            id: String(i),
            method: "GET",
            url: `/users/${encodeURIComponent(id)}?$select=id,mail,userPrincipalName,displayName`,
          })),
        }),
      },
    );
    for (const r of data.responses ?? []) {
      const user = r.status === 200 ? plannerUser(r.body) : null;
      if (user) result[group[Number(r.id)]] = user;
    }
  }
  return result;
}

/**
 * One plan's details. Personal (roster) plans aren't always served by v1.0, so a 404 there is
 * asked again of the preview API before it counts as missing.
 */
async function planById(accessToken: string, planId: string): Promise<GraphPlan> {
  const path = `/planner/plans/${encodeURIComponent(planId)}?$select=id,title,container,owner`;
  try {
    return await graph<GraphPlan>(accessToken, path);
  } catch (err) {
    if (err instanceof GraphError && err.status === 404) return graph<GraphPlan>(accessToken, `${GRAPH_BETA}${path}`);
    throw err;
  }
}

// --- Sync ------------------------------------------------------------------------------------------

type Target = { project_id: string; organisation_id: string; plan_id: string; sync_as_profile_id: string };

async function syncTarget(admin: Admin, target: Target) {
  try {
    const token = await accessTokenFor(admin, target.sync_as_profile_id);
    const planId = encodeURIComponent(target.plan_id);
    const plan = await planById(token, target.plan_id);
    const buckets = await graphAll<GraphBucket>(token, `/planner/plans/${planId}/buckets?$select=id,name,orderHint`);
    const tasks = mapTasks(await graphAll<GraphTask>(token, `/planner/plans/${planId}/tasks`), TIME_ZONE);
    const users = await plannerUsers(token, assigneeIds(tasks));
    const { data, error } = await admin.rpc("planner_apply_sync", {
      p_project: target.project_id,
      p_plan_title: plan.title ?? null,
      p_buckets: mapBuckets(buckets),
      p_tasks: tasks,
      p_users: users,
    });
    if (error) throw error;
    return { projectId: target.project_id, ok: true, result: data };
  } catch (err) {
    if (err instanceof ReconnectError) return { projectId: target.project_id, ok: false, error: err.message, code: "planner_reconnect" };
    const message =
      err instanceof GraphError && (err.status === 403 || err.status === 404)
        ? "The plan was deleted, or the person syncing it no longer has access to it in Planner."
        : err instanceof GraphError
          ? err.message
          : "Sync failed. ORMO will try again.";
    if (!(err instanceof GraphError)) console.error("planner-sync", target.project_id, err);
    await admin.rpc("planner_sync_failed", { p_project: target.project_id, p_error: message });
    return { projectId: target.project_id, ok: false, error: message };
  }
}

async function targets(admin: Admin, projectId: string | null) {
  const { data, error } = await admin.rpc("planner_sync_targets", {
    p_project: projectId,
    p_min_age: "10 minutes",
    p_limit: 25,
  });
  if (error) throw error;
  return (data ?? []) as Target[];
}

// --- Handler ---------------------------------------------------------------------------------------

serve("planner-sync", async (req) => {
  if (!CLIENT_ID || !CLIENT_SECRET || !TOKEN_KEY)
    return json({ error: "Planner import isn't set up yet.", code: "planner_not_configured" }, 503);
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const admin = adminClient();

  if (action === "scheduled") {
    if (!isServiceRoleRequest(req.headers.get("Authorization"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")))
      return json({ error: "Service role only." }, 403);
    const started = Date.now();
    const results = [];
    for (const target of await targets(admin, null)) {
      if (Date.now() - started > 100_000) break;
      results.push(await syncTarget(admin, target));
    }
    return json({ synced: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length });
  }

  const caller = await signedIn(req);
  if (!caller) return json({ error: "Sign in again." }, 401);
  const profileId = caller.user.id;

  if (action === "authorize") {
    const redirectUri = allowedRedirect(String(body.redirectUri ?? ""), ALLOWED_ORIGINS);
    if (!redirectUri) return json({ error: "Invalid redirect address." }, 400);
    const state = randomToken();
    const verifier = randomToken(48);
    const { error } = await admin.rpc("planner_save_oauth_state", {
      p_profile: profileId,
      p_state_hash: await sha256(state),
      p_code_verifier: verifier,
      p_redirect_uri: redirectUri,
    });
    if (error) return dbErrorResponse(error, "Couldn't start the Microsoft sign-in.");
    return json({ url: authorizeUrl({ clientId: CLIENT_ID, redirectUri, state, challenge: await pkceChallenge(verifier) }) });
  }

  if (action === "callback") {
    const code = String(body.code ?? "");
    const state = String(body.state ?? "");
    if (!code || !state) return json({ error: "Microsoft didn't return a sign-in code." }, 400);
    const { data: saved, error } = await admin.rpc("planner_take_oauth_state", {
      p_profile: profileId,
      p_state_hash: await sha256(state),
    });
    if (error) return dbErrorResponse(error, "Couldn't finish the Microsoft sign-in.");
    const pending = saved as { code_verifier: string; redirect_uri: string } | null;
    if (!pending) return json({ error: "This sign-in link has expired. Try connecting again.", code: "planner_state_expired" }, 400);
    const { ok, data: token } = await tokenEndpoint(
      tokenRequestBody({
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        code,
        redirectUri: pending.redirect_uri,
        verifier: pending.code_verifier,
      }),
    );
    if (!ok || !token.refresh_token || !token.id_token) {
      console.error("planner-sync: code exchange", token.error, token.error_description);
      return json({ error: "Microsoft didn't accept the sign-in. Try again, or ask your Microsoft 365 admin to allow ORMO PMO.", code: "planner_consent" }, 400);
    }
    const claims = idTokenClaims(token.id_token);
    if (!claims) return json({ error: "Microsoft didn't return your account details." }, 400);
    const { error: saveError } = await admin.rpc("planner_save_account", {
      p_profile: profileId,
      p_tenant: claims.tid,
      p_object: claims.oid,
      p_username: claims.username,
      p_display_name: claims.name,
      p_token_enc: await encryptToken(TOKEN_KEY, token.refresh_token),
      p_scopes: token.scope ?? null,
    });
    if (saveError) return dbErrorResponse(saveError, "Couldn't save the Microsoft connection.");
    return json({ connected: true, username: claims.username });
  }

  if (action === "plans") {
    try {
      const token = await accessTokenFor(admin, profileId);
      const plans = await graphAll<GraphPlan>(token, "/me/planner/plans?$select=id,title,container,owner");
      // Personal plans made without a group come from a separate list that only the preview API
      // has. Best effort: if Microsoft refuses it, the main list still shows.
      const personal = await graphAll<GraphPlan>(
        token,
        `${GRAPH_BETA}/me/planner/rosterPlans?$select=id,title,container,owner`,
      ).catch((err) => {
        console.warn("planner-sync: roster plans", err instanceof GraphError ? err.status : err);
        return [] as GraphPlan[];
      });
      return json({ plans: mapPlans([...plans, ...personal]) });
    } catch (err) {
      if (err instanceof ReconnectError) return json({ error: err.message, code: "planner_reconnect" }, 400);
      if (err instanceof GraphError) return json({ error: err.message, code: "planner_graph" }, 502);
      throw err;
    }
  }

  if (action === "link" || action === "sync") {
    const projectId = String(body.projectId ?? "");
    if (!UUID.test(projectId)) return json({ error: "Invalid project." }, 400);
    const { data: canManage, error: canError } = await caller.client.rpc("planner_can_manage", { p_project: projectId });
    if (canError) return dbErrorResponse(canError, "Couldn't check the project.");
    if (!canManage) return json({ error: "You can't change this project's tasks.", code: "forbidden" }, 403);
    const { data: project } = await caller.client.from("projects").select("organisation_id").eq("id", projectId).single();
    if (project) {
      const readOnly = await requireWritable(caller.client, project.organisation_id);
      if (readOnly) return readOnly;
    }

    if (action === "link") {
      const planId = String(body.planId ?? "").trim();
      if (!planId || planId.length > 200) return json({ error: "Choose a plan." }, 400);
      let title = "";
      let groupId: string | null = null;
      try {
        const token = await accessTokenFor(admin, profileId);
        const plan = await planById(token, planId);
        const mapped = mapPlans([plan])[0];
        if (!mapped) {
          console.warn("planner-sync: plan kind refused", plan.container?.type ?? "none");
          return json({ error: "Only Planner Basic plans can be imported. This one looks like a Planner Premium plan or a plan kept in a Loop or OneDrive file.", code: "planner_plan_kind" }, 400);
        }
        ({ title, groupId } = mapped);
      } catch (err) {
        if (err instanceof ReconnectError) return json({ error: err.message, code: "planner_reconnect" }, 400);
        if (err instanceof GraphError)
          return json({ error: "You don't have access to that plan in Planner.", code: "planner_plan_access" }, 400);
        throw err;
      }
      const { error: linkError } = await caller.client.rpc("link_planner_plan", {
        p_project: projectId,
        p_plan_id: planId,
        p_plan_title: title,
        p_group_id: groupId,
      });
      if (linkError) return dbErrorResponse(linkError, "Couldn't link the plan.");
    }

    const [target] = await targets(admin, projectId);
    if (!target) return json({ error: "This plan can't sync right now. Check its status on the project.", code: "planner_not_syncable" }, 400);
    const result = await syncTarget(admin, target);
    return json(result, result.ok ? 200 : 400);
  }

  return json({ error: "Unknown action." }, 400);
});
