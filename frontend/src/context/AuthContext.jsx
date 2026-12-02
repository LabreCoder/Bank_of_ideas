import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "../services/auth";
import { setListScope, setUnauthorizedHandler } from "../services/api";

// Quem está logado (fase 1C do login, docs/auth/PROXIMO_PASSO_1B_1C.md §4.1).
//
// status:
//   "loading"    — conferindo /auth/status e /auth/me
//   "no-admin"   — instância nova: ninguém criou o admin ainda (UC-01)
//   "signed-out" — precisa entrar
//   "signed-in"  — user preenchido
// sessionExpired: uma chamada recebeu 401 no meio do uso → modal por cima da
// página, sem desmontar o que estava aberto (UC-06).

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
  // Avisos mostrados uma vez depois de entrar (UC-04, UC-08).
  const [notices, setNotices] = useState([]);
  // Admin: "Show: Everyone / Only mine" (UC-16). Member sempre vê só o seu.
  const [scope, setScopeState] = useState(readScope);
  // E-mail do último /auth/me, em memória, para o modal de sessão expirada.
  const lastEmail = useRef(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  const applyUser = useCallback((me) => {
    setUser(me);
    lastEmail.current = me?.email ?? lastEmail.current;
    setListScope(me?.role === "admin" ? readScope() : "all");
  }, []);

  // Cada login/saída aumenta a geração: um refresh() que ainda estava em voo não
  // pode sobrescrever o resultado de um signIn/signOut feito depois (revisão da 1C).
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
        // Servidor fora do ar ou rede: não é "deslogado" (o cookie pode estar válido).
        setStatus("error");
        return null;
      }
      try {
        const { admin_exists: adminExists } = await authApi.status();
        if (gen !== generation.current) return null;
        setUser(null);
        setStatus(adminExists ? "signed-out" : "no-admin");
      } catch {
        if (gen === generation.current) setStatus("error");
      }
      return null;
    }
  }, [applyUser]);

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
      setNotices(result.notices || []);
      setSessionExpired(false);
      setStatus("signed-in");
      return result;
    },
    [applyUser]
  );

  // Convite aceito / senha redefinida: a API já iniciou a sessão.
  const signedInWith = useCallback(
    (result) => {
      generation.current += 1;
      applyUser(result.user);
      setNotices(result.notices || []);
      setSessionExpired(false);
      setStatus("signed-in");
    },
    [applyUser]
  );

  // Só limpa a tela quando o servidor confirmou a saída (204) ou a sessão já não
  // valia (401). Se a chamada falhar, a sessão continua e o erro sobe para a tela:
  // em computador compartilhado, um F5 não pode "entrar de novo" sozinho.
  const signOut = useCallback(async ({ everywhere = false } = {}) => {
    try {
      await (everywhere ? authApi.logoutAll() : authApi.logout());
    } catch (err) {
      if (err.status !== 401) throw err;
    }
    generation.current += 1;
    setUser(null);
    setNotices([]);
    setSessionExpired(false);
    setStatus("signed-out");
  }, []);

  const setScope = useCallback((next) => {
    const value = next === "mine" ? "mine" : "all";
    try {
      localStorage.setItem(SCOPE_STORAGE_KEY, value);
    } catch {
      // navegador sem armazenamento: vale só nesta aba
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
