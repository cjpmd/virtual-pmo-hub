// A demo guest who opens sign-in or sign-up leaves the guest session first, so the real account is
// a fresh one. The session provider then reports signed out and the page shows its form.
import { useEffect, useRef } from "react";
import { Splash } from "@/components/auth/splash";
import { endGuestSession } from "@/services/auth";

export function EndGuestSession() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void endGuestSession().catch(() => undefined);
  }, []);
  return <Splash label="Leaving the demo…" />;
}
