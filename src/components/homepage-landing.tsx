import { Navigate } from "@tanstack/react-router";
import { Splash } from "@/components/auth/splash";
import { useSession } from "@/components/auth/session-provider";
import { PublicHome } from "@/components/public-home";

/** Only public content is shown early; the existing session decides the redirect. */
export function HomepageLanding() {
  const session = useSession();
  if (session.status === "signed_in") return <Navigate to="/portfolio" replace />;
  if (session.status === "loading")
    return (
      <div className="home-session-loading">
        <div className="home-session-splash">
          <Splash label="Loading…" />
        </div>
        <div className="home-session-public">
          <PublicHome />
        </div>
      </div>
    );
  return <PublicHome />;
}
