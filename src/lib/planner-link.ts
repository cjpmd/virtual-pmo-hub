// Planner import: finds a plan's id in a link copied from Planner, for plans Microsoft's plan list
// doesn't show. Accepts links from the new Planner (planner.cloud.microsoft), the old web app
// (tasks.office.com), Teams links that carry a Planner address inside, and a bare plan id.
// The planner-sync function still checks the person can see the plan before importing it.

/** Planner plan ids are URL-safe base64, 28 characters today; allow some room either way. */
const PLAN_ID = /^[A-Za-z0-9_-]{16,64}$/;

/** Undo percent-encoding a few times: Teams links wrap the Planner address more than once. */
function decodeAll(value: string): string {
  let current = value;
  for (let i = 0; i < 4; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) break;
    current = next;
  }
  return current;
}

export function planIdFromLink(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (PLAN_ID.test(raw)) return raw;
  const text = decodeAll(raw);
  const patterns = [
    /[?&#]planId=([A-Za-z0-9_-]+)/i, // tasks.office.com …#/plantaskboard?groupId=…&planId=…
    /\/plan\/([A-Za-z0-9_-]+)/i, // planner.cloud.microsoft/webui/plan/<id>/view/board
    /\/planviews\/([A-Za-z0-9_-]+)/i, // tasks.office.com/<tenant>/Home/PlanViews/<id>
  ];
  for (const pattern of patterns) {
    const id = text.match(pattern)?.[1];
    if (id && PLAN_ID.test(id)) return id;
  }
  return null;
}
