// Planner import (one-way): the person's Microsoft account, their Planner Basic plans, and the
// links that feed a project's tasks from a plan. Microsoft calls go through the planner-sync edge
// function; the links are read from planner_plan_imports and changed through RPCs.
import { supabase } from "@/integrations/supabase/client";
import { invokeFunction } from "./functions";
import { unwrap } from "./service-error";

export interface PlannerAccount {
  connected: boolean;
  username: string | null;
  displayName: string | null;
  connectedAt: string | null;
  lastError: string | null;
}

export interface PlannerPlan {
  id: string;
  title: string;
  groupId: string | null;
}

export type PlannerLinkStatus = "active" | "needs_connection" | "failing";

export interface PlannerLink {
  projectId: string;
  planId: string;
  planTitle: string;
  status: PlannerLinkStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  taskCount: number;
  unmatchedAssignees: number;
  syncAsProfileId: string | null;
}

export interface SyncResult {
  ok: boolean;
  error?: string;
  result?: {
    created: number;
    updated: number;
    removed: number;
    tasks: number;
    unmatched_assignees: number;
    people_added?: number;
  };
}

/** Where Microsoft sends people back to (must be allowed in the Entra app and the function). */
export const plannerRedirectUri = (origin: string) => `${origin}/connect-microsoft/callback`;
/** Where to go after connecting; kept in sessionStorage across the Microsoft sign-in. */
export const PLANNER_RETURN_KEY = "ormo.planner.return";

/** Plans a project in ORMO already uses (in this organisation), for picking a new one. */
export const unlinkedPlans = (plans: PlannerPlan[], links: Pick<PlannerLink, "planId">[]) => {
  const used = new Set(links.map((l) => l.planId));
  return plans.filter((p) => !used.has(p.id));
};

/** The line shown with a link's status. */
export function linkStatusText(link: Pick<PlannerLink, "status" | "lastError">): string {
  if (link.status === "needs_connection")
    return link.lastError ?? "Nobody is connected to sync this plan.";
  if (link.status === "failing") return link.lastError ?? "The last sync failed.";
  return "Synced from Microsoft Planner";
}

export function syncSummary(result: SyncResult["result"]): string {
  if (!result) return "Synced";
  const parts = [`${result.tasks} task${result.tasks === 1 ? "" : "s"}`];
  if (result.created) parts.push(`${result.created} new`);
  if (result.updated) parts.push(`${result.updated} updated`);
  if (result.removed) parts.push(`${result.removed} removed`);
  let text = `Synced from Planner: ${parts.join(", ")}.`;
  if (result.people_added)
    text += ` Added ${result.people_added} ${result.people_added === 1 ? "person" : "people"} from Planner to People (no ORMO login).`;
  if (result.unmatched_assignees)
    text += ` ${result.unmatched_assignees} assignment${result.unmatched_assignees === 1 ? "" : "s"} couldn't be matched to a person.`;
  return text;
}

/** Import modes offered today (docs/design/planner-sync-modes.md, modes 1 and 2). */
export type PlannerImportMode = "sync" | "once";

export const PLANNER_IMPORT_MODES: {
  value: PlannerImportMode | "two_way_ormo" | "two_way_planner";
  title: string;
  description: string;
  available: boolean;
}[] = [
  {
    value: "sync",
    title: "Keep in sync with Planner (read-only here)",
    description:
      "The team keeps working in Planner. Tasks update from Planner every 15 minutes and can't be changed in ORMO. Everything else in ORMO (RAIDD, milestones, reports, benefits) works as usual.",
    available: true,
  },
  {
    value: "once",
    title: "Import once and manage in ORMO",
    description:
      "Copies the plan's buckets, tasks, dates, progress and assignees now. From then on the tasks are ORMO tasks you edit here; later changes in Planner don't come across and nothing goes back to Planner.",
    available: true,
  },
  {
    value: "two_way_ormo",
    title: "Two-way, ORMO wins",
    description:
      "Changes go both ways. If the same field changes in both places, ORMO's value is kept. Coming soon.",
    available: false,
  },
  {
    value: "two_way_planner",
    title: "Two-way, Planner wins",
    description:
      "Changes go both ways. If the same field changes in both places, Planner's value is kept. Coming soon.",
    available: false,
  },
];

/** The message after an "import once": how much came across, and that ORMO now owns it. */
export function importOnceSummary(result: SyncResult["result"]): string {
  const tasks = result?.tasks ?? 0;
  let text = `Imported ${tasks} task${tasks === 1 ? "" : "s"} from Planner. They're now managed in ORMO; Planner won't be updated.`;
  if (result?.people_added)
    text += ` Added ${result.people_added} ${result.people_added === 1 ? "person" : "people"} from Planner to People (no ORMO login).`;
  return text;
}

const toLink = (row: {
  project_id: string;
  plan_id: string;
  plan_title: string;
  status: string;
  last_synced_at: string | null;
  last_error: string | null;
  task_count: number;
  unmatched_assignees: number;
  sync_as_profile_id: string | null;
}): PlannerLink => ({
  projectId: row.project_id,
  planId: row.plan_id,
  planTitle: row.plan_title,
  status: row.status as PlannerLinkStatus,
  lastSyncedAt: row.last_synced_at,
  lastError: row.last_error,
  taskCount: row.task_count,
  unmatchedAssignees: row.unmatched_assignees,
  syncAsProfileId: row.sync_as_profile_id,
});

const LINK_COLUMNS =
  "project_id, plan_id, plan_title, status, last_synced_at, last_error, task_count, unmatched_assignees, sync_as_profile_id";

export async function getPlannerAccount(): Promise<PlannerAccount> {
  const data = unwrap(
    await supabase.rpc("planner_my_account"),
    "Loading your Microsoft account",
  ) as {
    connected?: boolean;
    username?: string | null;
    display_name?: string | null;
    connected_at?: string | null;
    last_error?: string | null;
  } | null;
  return {
    connected: Boolean(data?.connected),
    username: data?.username ?? null,
    displayName: data?.display_name ?? null,
    connectedAt: data?.connected_at ?? null,
    lastError: data?.last_error ?? null,
  };
}

export async function listPlannerLinks(orgId: string): Promise<PlannerLink[]> {
  return unwrap(
    await supabase.from("planner_plan_imports").select(LINK_COLUMNS).eq("organisation_id", orgId),
    "Loading linked Planner plans",
  ).map(toLink);
}

export async function getProjectPlannerLink(projectId: string): Promise<PlannerLink | null> {
  const rows = unwrap(
    await supabase.from("planner_plan_imports").select(LINK_COLUMNS).eq("project_id", projectId),
    "Loading the Planner link",
  );
  return rows[0] ? toLink(rows[0]) : null;
}

/** Starts the Microsoft sign-in; resolves to the URL to send the browser to. */
export async function startPlannerConnect(origin: string): Promise<string> {
  const data = await invokeFunction<{ url: string }>(
    "planner-sync",
    { action: "authorize", redirectUri: plannerRedirectUri(origin) },
    "Couldn't start the Microsoft sign-in.",
  );
  return data.url;
}

export async function finishPlannerConnect(code: string, state: string) {
  return invokeFunction<{ connected: boolean; username: string | null }>(
    "planner-sync",
    { action: "callback", code, state },
    "Couldn't connect your Microsoft account.",
  );
}

export async function disconnectPlanner(): Promise<number> {
  return unwrap(await supabase.rpc("disconnect_planner"), "Disconnecting your Microsoft account");
}

export async function listMyPlans(): Promise<PlannerPlan[]> {
  const data = await invokeFunction<{ plans: PlannerPlan[] }>(
    "planner-sync",
    { action: "plans" },
    "Couldn't load your Planner plans.",
  );
  return data.plans;
}

export async function linkPlannerPlan(projectId: string, planId: string): Promise<SyncResult> {
  return invokeFunction<SyncResult>(
    "planner-sync",
    { action: "link", projectId, planId },
    "Couldn't import the plan.",
  );
}

export async function syncPlannerPlan(projectId: string): Promise<SyncResult> {
  return invokeFunction<SyncResult>(
    "planner-sync",
    { action: "sync", projectId },
    "Couldn't sync the plan.",
  );
}

/** Stop syncing; the tasks stay as ordinary ORMO tasks. */
export async function unlinkPlannerPlan(projectId: string): Promise<number> {
  return unwrap(
    await supabase.rpc("unlink_planner_plan", { p_project: projectId }),
    "Unlinking the plan",
  );
}

/** Whether Planner assignees missing from People are added as people without a login. */
export async function getPlannerSettings(orgId: string): Promise<{ createPeople: boolean }> {
  const data = unwrap(
    await supabase.rpc("planner_settings", { p_org: orgId }),
    "Loading Planner settings",
  ) as { create_people?: boolean } | null;
  return { createPeople: data?.create_people ?? true };
}

export async function setPlannerCreatePeople(orgId: string, on: boolean) {
  return unwrap(
    await supabase.rpc("set_planner_create_people", { p_org: orgId, p_on: on }),
    "Saving the Planner setting",
  );
}

export async function takeOverPlannerSync(projectId: string) {
  return unwrap(
    await supabase.rpc("use_my_planner_account", { p_project: projectId }),
    "Syncing the plan with your account",
  );
}
