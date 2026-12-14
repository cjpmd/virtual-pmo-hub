import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { Splash } from "@/components/auth/splash";
import { Button } from "@/components/ui/button";
import { plannerImport } from "@/lib/features";
import { nextLocation, safeNext } from "@/lib/safe-next";
import { PLANNER_RETURN_KEY, finishPlannerConnect } from "@/services/planner-import";

// Planner import: Microsoft returns here after the person connects their account (?code&state, or
// ?error&error_description when they cancel or their organisation blocks the app). The code is
// exchanged by the planner-sync edge function; then the person goes back to where they started.
export const Route = createFileRoute("/connect-microsoft_/callback")({
  head: () => ({
    meta: [{ title: "Connecting Microsoft — ORMO PMO" }, { name: "robots", content: "noindex" }],
  }),
  ssr: false,
  component: PlannerCallback,
});

function readReturn(): string {
  try {
    const value = window.sessionStorage.getItem(PLANNER_RETURN_KEY);
    window.sessionStorage.removeItem(PLANNER_RETURN_KEY);
    return safeNext(value) ?? "/settings/integrations";
  } catch {
    return "/settings/integrations";
  }
}

async function finish() {
  const params = new URLSearchParams(window.location.search);
  const to = readReturn();
  const error = params.get("error");
  if (error) {
    const description = params.get("error_description") ?? "";
    return {
      to,
      error:
        error === "access_denied" && !/AADSTS65001|admin/i.test(description)
          ? "You cancelled the Microsoft sign-in."
          : /AADSTS(65001|90094|90099)|admin/i.test(description)
            ? "Your organisation needs a Microsoft 365 admin to approve ORMO PMO before you can connect. Ask them to approve it, then try again."
            : "Microsoft didn't complete the sign-in. Try again.",
    };
  }
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return { to, error: "Microsoft didn't return a sign-in code. Try again." };
  try {
    await finishPlannerConnect(code, state);
    return { to, error: null };
  } catch (e) {
    return {
      to,
      error: e instanceof Error ? e.message : "Couldn't connect your Microsoft account.",
    };
  }
}

function PlannerCallback() {
  const result = useQuery({
    queryKey: ["planner", "callback"],
    queryFn: finish,
    enabled: plannerImport,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  if (!plannerImport) return <Navigate to="/settings" replace />;
  if (result.isPending) return <Splash label="Connecting your Microsoft account…" />;
  const data = result.data;
  if (data && !data.error) return <Navigate {...nextLocation(data.to)} replace />;
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="font-display text-xl font-semibold">Microsoft account not connected</h1>
      <p className="text-sm text-muted-foreground">
        {data?.error ?? "Something went wrong. Please try again."}
      </p>
      <Button asChild>
        <Link {...nextLocation(data?.to ?? "/settings/integrations")}>Go back</Link>
      </Button>
    </div>
  );
}
