// GL-24: the browser side of an organisation's session rules (Settings › Members & invitations ›
// Sign-in and sessions).
//   - Idle sign-out: after the organisation's idle minutes without a click, key press, scroll or
//     touch in any ORMO tab, the person is signed out (a warning one minute before offers "Stay
//     signed in"). Tabs share activity through a BroadcastChannel, so working in one tab keeps the
//     others signed in. The database can't see activity, so this is enforced here only.
//   - Sign in again after N hours: enforced by the database (reads return nothing, writes are
//     refused). At that moment this reloads memberships so the gate shows "Sign in again" rather
//     than empty screens.
// Nothing happens for organisations without these rules.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getSessionSettings, idleState, sessionExpiresAt } from "@/services/access";
import { signOut } from "@/services/auth";
import { qk } from "@/services/query-keys";
import { useOrgId } from "./organisation-provider";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
const CHANNEL = "ormo-activity";
/** Activity is recorded at most this often (and shared with other tabs). */
const ACTIVITY_THROTTLE_MS = 5_000;
const TICK_MS = 5_000;

export function SessionGuard() {
  const orgId = useOrgId();
  const settings = useQuery({
    queryKey: qk.members.sessionSettings(orgId),
    queryFn: () => getSessionSettings(orgId),
    staleTime: 5 * 60_000,
  });
  const idleMinutes = settings.data?.idleMinutes ?? null;
  const expiresAt = settings.data ? sessionExpiresAt(settings.data) : null;
  return (
    <>
      {idleMinutes ? <IdleTimer minutes={idleMinutes} /> : null}
      {expiresAt ? <ExpiryWatch at={expiresAt} /> : null}
    </>
  );
}

function IdleTimer({ minutes }: { minutes: number }) {
  const lastActivity = useRef(Date.now());
  const [warningFor, setWarningFor] = useState<number | null>(null);
  const out = useMutation({ mutationFn: () => signOut("idle") });

  useEffect(() => {
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
    let lastShared = 0;
    const mark = (at = Date.now(), share = true) => {
      lastActivity.current = Math.max(lastActivity.current, at);
      if (share && channel && at - lastShared > ACTIVITY_THROTTLE_MS) {
        lastShared = at;
        channel.postMessage(at);
      }
    };
    const onActivity = () => mark();
    const onVisible = () => {
      if (document.visibilityState === "visible") mark();
    };
    if (channel)
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (typeof event.data === "number") mark(event.data, false);
      };
    for (const name of ACTIVITY_EVENTS)
      window.addEventListener(name, onActivity, { passive: true, capture: true });
    document.addEventListener("visibilitychange", onVisible);
    const tick = window.setInterval(() => {
      const state = idleState(minutes, lastActivity.current, Date.now());
      if (state.expired) {
        window.clearInterval(tick);
        setWarningFor(null);
        out.mutate();
      } else setWarningFor(state.warning ? Math.ceil(state.signOutIn / 1000) : null);
    }, TICK_MS);
    return () => {
      window.clearInterval(tick);
      for (const name of ACTIVITY_EVENTS)
        window.removeEventListener(name, onActivity, { capture: true });
      document.removeEventListener("visibilitychange", onVisible);
      channel?.close();
    };
    // out.mutate is stable; restart only when the limit changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes]);

  return (
    <Dialog open={warningFor !== null} onOpenChange={(open) => !open && setWarningFor(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you still there?</DialogTitle>
          <DialogDescription>
            For security, your organisation signs people out after {minutes} minutes without
            activity. You'll be signed out in about {warningFor ?? 0} seconds. Anything you haven't
            saved will be lost.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => out.mutate()}>
            Sign out now
          </Button>
          <Button
            onClick={() => {
              // The click itself counts as activity (pointerdown); close the warning.
              lastActivity.current = Date.now();
              setWarningFor(null);
            }}
          >
            Stay signed in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** When the organisation's "sign in again after N hours" passes, reload memberships. */
function ExpiryWatch({ at }: { at: number }) {
  const queryClient = useQueryClient();
  useEffect(() => {
    // Timers can't wait longer than ~24.8 days; limits are at most 7 days.
    const wait = Math.max(0, Math.min(at - Date.now() + 1_000, 2_000_000_000));
    const timer = window.setTimeout(() => {
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === "me" && query.queryKey[2] === "memberships",
      });
    }, wait);
    return () => window.clearTimeout(timer);
  }, [at, queryClient]);
  return null;
}
