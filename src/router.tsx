import { MutationCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { routeTree } from "./routeTree.gen";
import { abortPageReads, installPageReadAbort } from "./lib/page-reads";
import { isNewPage } from "./lib/scroll";
import { setSharedQueryClient } from "./services/shared-query";
import { errorMessage, isServiceError } from "./services/service-error";

/**
 * Only failures that might succeed on a second try are retried. A timeout is not: it would
 * most likely time out again, adding load, so the screen shows "try again" straight away.
 */
const shouldRetry = (failureCount: number, error: unknown) =>
  failureCount < 2 &&
  (!isServiceError(error) || error.kind === "network" || error.kind === "unknown");

const wasCancelled = (error: unknown) => isServiceError(error) && error.kind === "cancelled";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: shouldRetry, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
    // Every failed write is reported the same way. Screens show read errors inline.
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        // GL-5: a write refused as read-only means the banner is out of date; ask again.
        if (isServiceError(error) && error.kind === "read_only")
          void queryClient.invalidateQueries({
            predicate: (query) => query.queryKey[0] === "org" && query.queryKey[2] === "access",
          });
        // GL-23: the organisation now requires Microsoft sign-in and this session doesn't meet it.
        // Reloading memberships lets the gate show the "sign in with Microsoft" screen.
        if (isServiceError(error) && error.kind === "microsoft_signin_required")
          void queryClient.invalidateQueries({
            predicate: (query) => query.queryKey[0] === "me" && query.queryKey[2] === "memberships",
          });
        if (mutation.meta?.["silent"]) return;
        toast.error(errorMessage(error));
      },
    }),
  });

  // Browser only: on the server getRouter runs per request, and a module-level cache would be
  // shared between people's requests.
  if (typeof window !== "undefined") setSharedQueryClient(queryClient);

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  // Scroll moves only on a change of page. TanStack Router resets the window to the top on every
  // navigation unless it is told resetScroll: false, and tabs, filters, view toggles and period
  // selectors all write the URL's search params. So a navigation that keeps the pathname (search
  // or hash only) keeps the scroll position, unless the caller asks for a reset explicitly. Back
  // and forward don't go through here: scroll restoration returns them to where the page was.
  const commitLocation = router.commitLocation;
  router.commitLocation = (next) =>
    commitLocation({
      ...next,
      resetScroll: next.resetScroll ?? isNewPage(router.latestLocation.pathname, next.pathname),
    });

  // Leaving a page abandons its reads. Anything still on screen afterwards (the shell) that was
  // cancelled loads again once the new page has resolved.
  installPageReadAbort(import.meta.env.VITE_SUPABASE_URL ?? "");
  router.subscribe("onBeforeNavigate", (event) => {
    if (event.pathChanged) abortPageReads();
  });
  router.subscribe("onResolved", () => {
    void queryClient.refetchQueries({
      type: "active",
      predicate: (query) => query.state.status === "error" && wasCancelled(query.state.error),
    });
  });

  return router;
};
