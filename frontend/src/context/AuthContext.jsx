import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "../services/auth";
import { setListScope, setUnauthorizedHandler } from "../services/api";
import { queryClient } from "../queryClient";
import { applyAccountLanguage } from "../i18n";

// Who is signed in (login phase 1C, docs/accounts-and-login/04-phases-1b-1c-execution-log.md §4.1).
//
// status:
//   "loading"    — checking /auth/status and /auth/me
//   "no-admin"   — new instance: nobody has created the admin yet (UC-01)
//   "signed-out" — needs to sign in
//   "signed-in"  — user filled in
// sessionExpired: a call got a 401 mid-use → modal over the
// page, without unmounting what was open (UC-06).

const AuthContext = createContext(null);

const SCOPE_STORAGE_KEY = "content-planner-scope";

function readScope() {
  try {
    return localStorage.getItem(SCOPE_STORAGE_KEY) === "mine" ? "mine" : "all";
  } catch {
    return "all";
  }
}

export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  // Notices shown once after signing in (UC-04, UC-08).
  const [notices, setNotices] = useState([]);
  // Admin: "Show: Everyone / Only mine" (UC-16). Members always see only their own.
  const [scope, setScopeState] = useState(readScope);
  // Email from the last /auth/me, in memory, for the session-expired modal.
  const lastEmail = useRef(null);
  const statusRef = useRef(status);
  statusRef.current = status;
  // Account whose data is in the list cache (queryClient.js).
  const cachedUserId = useRef(null);

  // Signed out or switched accounts: nothing from the previous account's cache may show up.
  const forgetCachedData = useCallback(() => {
    queryClient.clear();
    cachedUserId.current = null;
  }, []);

  const applyUser = useCallback((me) => {
    const nextId = me?.id ?? null;
    if (cachedUserId.current !== null && nextId !== cachedUserId.current) queryClient.clear();
    cachedUserId.current = nextId;
    setUser(me);
    lastEmail.current = me?.email ?? lastEmail.current;
    setListScope(me?.role === "admin" ? readScope() : "all");
    // Interface language (docs/translation/01-analysis-plan-and-execution.md §2): the account's
    // choice wins; an account with no choice yet keeps the language already in use (e.g. the one
    // picked on the login screen) and saves it. Saving is best effort: a failure changes nothing.
    if (me) {
      const toSave = applyAccountLanguage(me.language);
      if (toSave) authApi.setLanguage(toSave).catch(() => {});
    }
  }, []);

  // Each sign-in/sign-out bumps the generation: a refresh() still in flight
  // must not overwrite the result of a signIn/signOut made later (1C review).
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const gen = generation.current;
    try {
      const me = await authApi.me();
      if (gen !== generation.current) return null;
      applyUser(me);
      setStatus("signed-in");
      return me;
    } catch (err) {
      if (gen !== generation.current) return null;
      if (err.status !== 401) {
        // Server down or network error: that's not "signed out" (the cookie may still be valid).
        setStatus("error");
        return null;
      }
      try {
        const { admin_exists: adminExists } = await authApi.status();
        if (gen !== generation.current) return null;
        forgetCachedData();
        setUser(null);
        setStatus(adminExists ? "signed-out" : "no-admin");
      } catch {
        if (gen === generation.current) setStatus("error");
      }
      return null;
    }
  }, [applyUser, forgetCachedData]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (statusRef.current === "signed-in") setSessionExpired(true);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const signIn = useCallback(
    async (email, password, remember = false) => {
      const result = await authApi.login(email, password, remember);
      generation.current += 1;
      applyUser(result.user);
      // Same account (e.g. signed in again after the session expired): the cache stays,
      // but it is refreshed in the background. Another account: applyUser already cleared the cache.
      queryClient.invalidateQueries();
      setNotices(result.notices || []);
      setSessionExpired(false);
      setStatus("signed-in");
      return result;
    },
    [applyUser]
  );

  // Invite accepted / password reset: the API has already started the session.
  const signedInWith = useCallback(
    (result) => {
      generation.current += 1;
      applyUser(result.user);
      queryClient.invalidateQueries();
      setNotices(result.notices || []);
      setSessionExpired(false);
      setStatus("signed-in");
    },
    [applyUser]
  );

  // Only clears the screen when the server confirmed the sign-out (204) or the session was
  // no longer valid (401). If the call fails, the session continues and the error goes up to the screen:
  // on a shared computer, an F5 must not "sign in again" by itself.
  const signOut = useCallback(async ({ everywhere = false } = {}) => {
    try {
      await (everywhere ? authApi.logoutAll() : authApi.logout());
    } catch (err) {
      if (err.status !== 401) throw err;
    }
    generation.current += 1;
    forgetCachedData();
    setUser(null);
    setNotices([]);
    setSessionExpired(false);
    setStatus("signed-out");
  }, [forgetCachedData]);

  const setScope = useCallback((next) => {
    const value = next === "mine" ? "mine" : "all";
    try {
      localStorage.setItem(SCOPE_STORAGE_KEY, value);
    } catch {
      // browser without storage: applies only to this tab
    }
    setListScope(value);
    setScopeState(value);
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      isAdmin: user?.role === "admin",
      scope: user?.role === "admin" ? scope : "all",
      setScope,
      notices,
      dismissNotice: (index) => setNotices((prev) => prev.filter((_, i) => i !== index)),
      // A notice raised by the app itself (e.g. the top-bar language menu could not save, UX-13).
      addNotice: (text) => setNotices((prev) => (prev.includes(text) ? prev : [...prev, text])),
      sessionExpired,
      lastEmail: lastEmail.current,
      refresh,
      setUser: applyUser,
      signIn,
      signedInWith,
      signOut,
    }),
    [status, user, scope, setScope, notices, sessionExpired, refresh, applyUser, signIn, signedInWith, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
