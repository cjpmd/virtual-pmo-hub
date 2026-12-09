import { createFileRoute } from "@tanstack/react-router";
import { Splash } from "@/components/auth/auth-gate";
import { AuthSplit } from "@/components/marketing/auth-split";
import { siteFontLinks } from "@/components/marketing/site-fonts";
import { DemoEntry, GuestDemoStart } from "@/components/auth/demo-entry";
import { useSession } from "@/components/auth/session-provider";

const title = "View demo — ORMO PMO";
const description = "Explore the ORMO PMO demo portfolio, read-only, with no account needed.";

export const Route = createFileRoute("/auth/demo")({
  ssr: false,
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: siteFontLinks,
  }),
  component: ViewDemo,
});

function ViewDemo() {
  const session = useSession();
  if (session.status === "loading") return <Splash label="Checking your session…" />;
  // No account needed: a signed-out visitor becomes an anonymous demo guest.
  if (session.status === "signed_out")
    return (
      <AuthSplit title="View demo">
        <GuestDemoStart />
      </AuthSplit>
    );
  return (
    <AuthSplit title="View demo">
      <DemoEntry key={session.user.id} userId={session.user.id} />
    </AuthSplit>
  );
}
