import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Fragment, lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { isPublicPath } from "../lib/public-paths";
import { Splash } from "../components/auth/splash";
import { SessionProvider } from "../components/auth/session-provider";
import { Toaster } from "../components/ui/sonner";

// GL-18: the signed-in app (gate, shell, Issue task sheet) loads only for signed-in pages.
const SignedInShell = lazy(() =>
  import("../components/signed-in-shell").then((module) => ({ default: module.SignedInShell })),
);

/**
 * Signed-in pages render the loading splash on the server and on the first client render (as
 * AuthGate always did while the session loads), then load the shell. Rendering the lazy shell
 * during hydration would mismatch: by the time its chunk arrives the session has moved on.
 */
function SignedInApp({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <Splash />;
  return (
    <Suspense fallback={<Splash />}>
      <SignedInShell>{children}</SignedInShell>
    </Suspense>
  );
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Your PMO workspace — ORMO PMO" },
      {
        name: "description",
        content:
          "Sign in to ORMO PMO to see your organisation's portfolios, programmes, projects, risks, decisions and reports.",
      },
      { name: "author", content: "ORMO PMO" },
      { property: "og:title", content: "Your PMO workspace — ORMO PMO" },
      {
        property: "og:description",
        content:
          "Sign in to ORMO PMO to see your organisation's portfolios, programmes, projects, risks, decisions and reports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700&family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap",
      },
      // The ORMO mark (public/brand/ormo-mark.png is the same mark for the site logo).
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // The homepage-only head script adds a non-authentication presentation hint before paint.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // Public only when both the target and the page actually rendered are public: during a
  // redirect the target changes first, and a protected page must never render outside the gate.
  const bare = useRouterState({
    select: (state) =>
      isPublicPath(state.location.pathname) &&
      isPublicPath(state.matches[state.matches.length - 1]?.pathname ?? state.location.pathname),
  });

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {bare ? (
          <Outlet />
        ) : (
          <SignedInApp>
            <Outlet />
          </SignedInApp>
        )}
      </SessionProvider>
      <Toaster richColors closeButton />
    </QueryClientProvider>
  );
}
