import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getListScope } from "./api";
import { ideasApi } from "./ideas";
import { planningApi } from "./planning";
import { cycleApi } from "./cycle";
import { categoriesApi } from "./categories";
import { ownersApi } from "./owners";
import { usersApi } from "./users";

// Lists stored in the cache (see queryClient.js). Each list has a key; the ones
// that depend on "Everyone / Only mine" (admin) carry the scope in the key, so
// one choice never shows the other's list.
// fetch(options): in scoped lists, `scope` comes from the key itself (not from
// what is chosen on screen at the moment), so the response always matches the key
// it is stored under.
const LISTS = {
  ideas: { fetch: (options) => ideasApi.list(options), scoped: true },
  planning: { fetch: (options) => planningApi.list(options), scoped: true },
  cycle: { fetch: (options) => cycleApi.list(options), scoped: true },
  category: { fetch: (options) => categoriesApi.list(options) },
  owner: { fetch: (options) => ownersApi.list(options) },
  users: { fetch: (options) => usersApi.list(options) },
};

// Stable empty list: until the first fetch arrives, the pages' useMemo
// don't recompute on every render.
const EMPTY = Object.freeze([]);

export function listKey(name) {
  return LISTS[name].scoped ? [name, getListScope()] : [name];
}

/**
 * List from the cache, in the same shape as a useState: [list, setList, query].
 *
 * - `list`: the stored data (or [] until the first fetch arrives).
 * - `setList(value | (previous) => next)`: updates the cache right away, after
 *   a write, without waiting for the new fetch. Other screens using the same
 *   list see the change.
 * - `query`: fetch state (isPending = no data yet, error, refetch...).
 */
export function useList(name, options) {
  const queryClient = useQueryClient();
  const key = listKey(name);
  const keyId = key.join("|");
  const list = LISTS[name];
  const query = useQuery({
    queryKey: key,
    // TanStack's `signal` is left out on purpose: using it cancels the fetch
    // when the screen that requested it leaves (quick page switch), throwing away
    // a response that was about to fill the cache, and in development mode
    // (StrictMode mounts every screen twice) each first fetch went out twice.
    // A request already sent reaches the server anyway.
    queryFn: ({ queryKey }) => list.fetch(list.scoped ? { scope: queryKey[1] } : {}),
    ...options,
  });
  const setList = useCallback(
    (updater) =>
      queryClient.setQueryData(key, (old) => (typeof updater === "function" ? updater(old ?? []) : updater)),
    [queryClient, keyId] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return [query.data ?? EMPTY, setList, query];
}

/**
 * Combined state of a screen's lists:
 * - loading: some list has no data yet (first visit);
 * - loadError: message from the first list that failed with no stored data;
 * - refetch(): waits for the refreshed lists (e.g. before unlocking a row
 *   after an action). If the write already triggered the fetch (queryClient.js),
 *   waits for that same one, without cancelling and asking again (cancelRefetch: false).
 */
export function useListsStatus(queries, fallbackMessage) {
  const loading = queries.some((q) => q.isPending && q.fetchStatus !== "idle");
  const failed = queries.find((q) => q.isError && q.data === undefined);
  const loadError = failed ? failed.error?.message || fallbackMessage : null;
  const refetch = useCallback(
    () => Promise.all(queries.map((q) => q.refetch({ cancelRefetch: false }))),
    queries.map((q) => q.refetch) // eslint-disable-line react-hooks/exhaustive-deps
  );
  return useMemo(() => ({ loading, loadError, refetch }), [loading, loadError, refetch]);
}
