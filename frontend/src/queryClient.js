import { QueryClient } from "@tanstack/react-query";
import { setMutationListener } from "./services/api";

// List cache (TanStack Query), docs/performance/2026-12-06-page-switch-slowness-analysis.md §3.2.
//
// "Stale-while-revalidate" pattern: when a page opens, the last stored list
// shows up immediately; if it is older than 30 s, a fresh fetch runs in the background
// and updates the screen when it arrives. Switching pages within 30 s fetches nothing.
//
// - gcTime (default, 5 min): a list no screen is using is kept for that long
//   and then discarded.
// - refetchOnWindowFocus (default): coming back to the browser tab refreshes the
//   stale lists, to see what someone else changed.
// - retry: only retries network or server failures (5xx); a 401/403/404
//   doesn't change by trying again.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => (!error?.status || error.status >= 500) && failureCount < 2,
    },
  },
});

// Invalidation: any successful write (create, edit, delete...) marks
// every list as stale. Those of the open screen are fetched again right away;
// the others, the next time some screen uses them. That way data derived on the
// server (e.g. cycle progress after ticking a checklist item)
// never goes stale on another page.
setMutationListener(() => queryClient.invalidateQueries());
