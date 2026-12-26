import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useRouterState } from "@tanstack/react-router";
import { Eye, LogOut } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { SupportLink } from "@/components/support-link";
import { Button } from "@/components/ui/button";
import { selfSignup } from "@/lib/features";
import { consumeSignOutReason, consumeSigningOut, signOut } from "@/services/auth";
import { needsTwoStepCode } from "@/services/mfa";
import { errorMessage } from "@/services/service-error";
import { OrganisationProvider, useOrganisationState } from "./organisation-provider";
import { accessBlockedTitle } from "@/services/access";
import { AccessBlocked } from "./access-blocked";
import { useSession } from "./session-provider";
import { SessionGuard } from "./session-guard";
import { SettingsSync } from "./settings-sync";
import { Splash } from "./splash";
import { TermsGate } from "./terms-gate";
import { TwoStepPrompt } from "./two-step";
import { isPublicPath } from "@/lib/public-paths";

// GL-18: isPublicPath and Splash live in small modules so the root route and public pages can
// use them without loading the gate (and the signed-in app behind it).
export { isPublicPath, Splash };

/**
 * Route protection. Signed-out visitors go to /login (and come back afterwards, unless they
 * signed out on purpose); signed-in users without an organisation go to organisation setup
 * (or, with organisation creation switched off, see the "no organisation" screen). RLS remains the real boundary:
 * this only decides what to render.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const reloadMemberships = () =>
    void queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "me" && query.queryKey[2] === "memberships",
    });
  const navigate = useNavigate();
  const href = useRouterState({ select: (state) => state.location.href });
  const hrefRef = useRef(href);
  hrefRef.current = href;
  const redirected = useRef(false);
  const wasSignedIn = useRef(false);

  // Redirect once per sign-out. (<Navigate> re-navigates whenever this component re-renders,
  // which it does on every router state change during the redirect itself.)
  useEffect(() => {
    if (session.status === "signed_in") {
      redirected.current = false;
      wasSignedIn.current = true;
    }
    if (session.status !== "signed_out" || redirected.current) return;
    redirected.current = true;
    const next = consumeSigningOut() ? undefined : hrefRef.current;
    // GL-24: say why, when the app signed them out (idle, expired) or the session ended by itself
    // while they were using the app (its refresh was refused). Not for a deliberate sign-out or a
    // first visit.
    const reason = consumeSignOutReason() ?? (next && wasSignedIn.current ? "ended" : undefined);
    wasSignedIn.current = false;
    const keepNext = next && next !== "/" && !isPublicPath(next.split("?")[0] ?? "");
    void navigate({
      to: "/login",
      search: { ...(keepNext ? { next } : {}), ...(reason ? { reason } : {}) },
      replace: true,
    });
  }, [session.status, navigate]);

  if (session.status === "loading") return <Splash />;
  if (session.status === "signed_out") return <Splash label="Taking you to sign in…" />;
  // Two-step verification: entering the code replaces the session, which opens the app. The database
  // shows no organisation until then, so memberships are read again afterwards.
  if (needsTwoStepCode(session.session))
    return (
      <CentredCard title="Enter your code">
        <p className="mb-4 text-sm text-muted-foreground">
          Two-step verification is on for{" "}
          <strong className="text-foreground">{session.user.email}</strong>. Open your authenticator
          app and enter the 6-digit code it shows.
        </p>
        <TwoStepPrompt onDone={reloadMemberships} />
        <p className="mt-5 text-xs text-muted-foreground">
          Lost your phone? Contact support, below, and we'll help you back in.
        </p>
        <div className="mt-2">
          <SignOutButton />
        </div>
      </CentredCard>
    );
  return <OrganisationGate>{children}</OrganisationGate>;
}

function OrganisationGate({ children }: { children: ReactNode }) {
  const state = useOrganisationState();
  if (state.status === "loading") return <Splash />;
  if (state.status === "error")
    return (
      <CentredCard title="We couldn't load your account">
        <p className="text-sm text-muted-foreground">{errorMessage(state.error)}</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={state.retry}>Try again</Button>
          <SignOutButton />
        </div>
      </CentredCard>
    );
  if (state.status === "none" && state.signInBlocked.length > 0)
    return (
      <CentredCard title={accessBlockedTitle(state.signInBlocked)}>
        <AccessBlocked blocks={state.signInBlocked} />
      </CentredCard>
    );
  // GL-26: they were removed from their only organisation (or it was deleted).
  if (state.status === "none" && state.lostAccess)
    return <LostAccess email={state.profile.email} />;
  if (state.status === "none")
    return selfSignup ? (
      <Navigate to="/signup/setup" replace />
    ) : (
      <NoOrganisation email={state.profile.email} />
    );
  return (
    <OrganisationProvider value={state.value}>
      <TermsGate>
        <SettingsSync>{children}</SettingsSync>
        <SessionGuard />
      </TermsGate>
    </OrganisationProvider>
  );
}

function LostAccess({ email }: { email: string }) {
  return (
    <CentredCard title="You no longer have access">
      <p className="text-sm text-muted-foreground">
        You're signed in as <strong className="text-foreground">{email}</strong>, but you're no
        longer a member of the organisation you were using. An administrator may have removed you,
        or the organisation may have been closed.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        If that's a mistake, ask the organisation's administrator to invite you again.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {selfSignup && (
          <Button asChild variant="outline">
            <Link to="/signup/setup">Set up a new organisation</Link>
          </Button>
        )}
        <SignOutButton />
      </div>
    </CentredCard>
  );
}

function NoOrganisation({ email }: { email: string }) {
  return (
    <CentredCard title="You're not in an organisation yet">
      <p className="text-sm text-muted-foreground">
        You're signed in as <strong className="text-foreground">{email}</strong>, but no
        organisation has added you.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">Ask your administrator for an invite.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild>
          <Link to="/auth/demo">
            <Eye />
            View demo
          </Link>
        </Button>
        <SignOutButton />
      </div>
    </CentredCard>
  );
}

export function SignOutButton() {
  const out = useMutation({ mutationFn: () => signOut() });
  return (
    <Button variant="ghost" onClick={() => out.mutate()} disabled={out.isPending}>
      <LogOut />
      Sign out
    </Button>
  );
}

export function CentredCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 p-6">
      <div className="w-full max-w-md rounded-xl border border-border/70 bg-card p-8 shadow-sm">
        {/* The wordmark's text is dark navy, so dark mode shows the mark with live text. */}
        <img
          src="/brand/ormo-logo.png"
          alt="ORMO PMO"
          width={160}
          height={64}
          className="h-16 w-auto dark:hidden"
        />
        <p className="hidden items-center gap-2 text-sm font-semibold dark:flex">
          <img src="/brand/ormo-mark.png" alt="" width={24} height={24} className="size-6" />
          ORMO PMO
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold">{title}</h1>
        <div className="mt-3">{children}</div>
      </div>
      <footer className="mt-6 text-center text-xs text-muted-foreground">
        © ORMO PMO · <SupportLink />
      </footer>
    </div>
  );
}
