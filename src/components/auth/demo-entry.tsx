import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { Eye, LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useCaptcha } from "@/components/auth/captcha";
import { joinDemoAsViewer, signInAsGuest } from "@/services/auth";
import { qk } from "@/services/query-keys";
import { errorMessage } from "@/services/service-error";

/** Kept outside the organisation gate so first-time visitors can join without onboarding. */
export function DemoEntry({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const started = useRef(false);
  const join = useMutation({
    meta: { silent: true },
    mutationFn: joinDemoAsViewer,
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["org"] });
      await queryClient.invalidateQueries({ queryKey: qk.memberships(userId) });
    },
  });
  const { mutate } = join;
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate();
  }, [mutate]);

  if (join.isSuccess) return <Navigate to="/portfolio" replace />;
  if (join.isError)
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-muted-foreground">
          {errorMessage(join.error)}
        </p>
        <Button onClick={() => join.mutate()}>
          <Eye />
          Try again
        </Button>
      </div>
    );
  return (
    <p
      role="status"
      aria-live="polite"
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      <LoaderCircle className="size-4 animate-spin" />
      Opening the demo…
    </p>
  );
}

/** Supabase refuses anonymous sign-ins while they're switched off (anonymous_provider_disabled). */
export function guestSignInsOff(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  const message = (error as { cause?: { message?: string } } | null)?.cause?.message ?? "";
  return code === "anonymous_provider_disabled" || /anonymous sign-ins are disabled/i.test(message);
}

/**
 * Open demo: a signed-out visitor becomes an anonymous guest (no account, no email). Once the
 * session exists, /auth/demo renders DemoEntry, which joins the demo as a viewer.
 */
export function GuestDemoStart() {
  const captcha = useCaptcha();
  const start = useMutation({
    meta: { silent: true },
    mutationFn: () => signInAsGuest(captcha.token),
    onSettled: captcha.reset,
  });
  const { mutate, isIdle } = start;
  const { ready } = captcha;
  useEffect(() => {
    if (ready && isIdle) mutate();
  }, [ready, isIdle, mutate]);

  // Until anonymous sign-ins are switched on in Supabase, fall back to signing in to view the demo.
  if (start.isError && guestSignInsOff(start.error))
    return <Navigate to="/login" search={{ next: "/auth/demo" }} replace />;
  if (start.isError)
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-muted-foreground">
          {errorMessage(start.error)}
        </p>
        <Button onClick={() => start.mutate()} disabled={!captcha.ready}>
          <Eye />
          Try again
        </Button>
      </div>
    );
  return (
    <div className="space-y-4">
      {captcha.widget}
      <p
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <LoaderCircle className="size-4 animate-spin" />
        Opening the demo…
      </p>
    </div>
  );
}
