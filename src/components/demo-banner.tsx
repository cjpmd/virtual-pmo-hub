// Shown to demo guests (viewers of the demo organisation): the demo is read-only sample data,
// and their own organisation, with its free trial, starts at organisation setup.
import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { useOrganisation } from "@/components/auth/organisation-provider";
import { useSession } from "@/components/auth/session-provider";
import { Button } from "@/components/ui/button";
import { selfSignup } from "@/lib/features";
import { isGuestUser } from "@/services/auth";

/** True for someone looking at the demo as a guest, not for the team that maintains it. */
export function isDemoGuest(organisation: { isDemo: boolean; role: string }) {
  return organisation.isDemo && organisation.role === "viewer";
}

export function DemoBanner() {
  const { organisation } = useOrganisation();
  // An anonymous guest creates an account first (sign-up ends the guest session); a signed-in
  // viewer goes straight to organisation setup.
  const guest = isGuestUser(useSession().user);
  if (!selfSignup || !isDemoGuest(organisation)) return null;
  return (
    <div
      role="status"
      data-banner="demo"
      className="border-b border-primary/30 bg-primary/10 px-4 py-2.5 text-sm text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 sm:items-center">
          <Eye className="size-4 shrink-0" />
          <span>
            <strong className="font-semibold">You're viewing the demo</strong> (read-only sample
            data). Set up your own organisation with a 14-day free trial, no card needed.
          </span>
        </p>
        <Button asChild size="sm" className="w-full sm:w-auto">
          <Link to={guest ? "/signup" : "/signup/setup"}>Start your free trial</Link>
        </Button>
      </div>
    </div>
  );
}
