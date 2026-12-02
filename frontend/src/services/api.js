import { friendlyValidationMessage } from "../utils/validationMessages.js";

// E01: por padrão chama /api no próprio frontend (proxy do Vite em dev, nginx
// em produção). VITE_API_URL continua permitindo apontar para outra API.
const BASE_URL = import.meta.env.VITE_API_URL || "/api";

// Login (fase 1C, docs/auth/PROXIMO_PASSO_1B_1C.md):
// - o cookie de sessão (httpOnly) vai junto em toda requisição (credentials);
// - o cabeçalho X-Requested-With faz parte da proteção anti-CSRF da API (SEC-05);
// - um 401 fora das rotas /auth avisa o AuthContext, que abre "Your session has
//   expired" por cima da página, sem perder o que estava digitado (UC-06);
// - o admin escolhe "Everyone / Only mine": as listas de ideias, plannings e
//   ciclos ganham ?scope=mine (a API ignora o parâmetro para member).
const CSRF_HEADERS = { "X-Requested-With": "BankOfIdeas" };
const SCOPED_LISTS = new Set(["/ideas/", "/planning/", "/cycle/"]);

let unauthorizedHandler = null;
let listScope = "all";

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setListScope(scope) {
  listScope = scope === "mine" ? "mine" : "all";
}

// Tour (v1): avisa quando uma criação/edição deu certo, para o tour reler o
// progresso sem a pessoa precisar trocar de página (revisão do tour, achado 4).
let mutationListener = null;

export function setMutationListener(listener) {
  mutationListener = listener;
}

const PUBLIC_AUTH_PATHS = new Set([
  "/auth/login",
  "/auth/status",
  "/auth/logout",
  "/auth/token/check",
  "/auth/accept-invite",
  "/auth/reset-password",
]);

function isPublicAuthCall(path, method) {
  return PUBLIC_AUTH_PATHS.has(path) || (path === "/auth/me" && method === "GET");
}

function withScope(path, method) {
  if (method !== "GET" || listScope !== "mine" || !SCOPED_LISTS.has(path)) return path;
  return `${path}?scope=mine`;
}

async function request(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const res = await fetch(`${BASE_URL}${withScope(path, method)}`, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...CSRF_HEADERS, ...options.headers },
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // response wasn't JSON, keep statusText
    }

    // 401 em rota pública de login (ou na checagem inicial de /auth/me) é esperado;
    // em qualquer outra, inclusive Profile (PUT /auth/me, troca de senha), a sessão venceu.
    if (res.status === 401 && unauthorizedHandler && !isPublicAuthCall(path, method)) {
      unauthorizedHandler();
    }

    // FastAPI manda 422 de validação como lista de { loc, msg }.
    let message;
    if (typeof detail === "string") {
      message = detail.replace(/^Value error, /, "");
    } else if (Array.isArray(detail)) {
      message = detail.map(friendlyValidationMessage).join(" ");
    } else {
      message = detail?.message || JSON.stringify(detail);
    }

    // status/detail ficam no erro pra quem precisa tratar 409/422 estruturados
    // (ex.: confirmação de data e conflitos de due date nos Cycles).
    const error = new Error(message);
    error.status = res.status;
    error.detail = detail;
    throw error;
  }

  if (method !== "GET" && mutationListener && !path.startsWith("/auth/")) mutationListener();

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  get: (path) => request(path),
  post: (path, data) => request(path, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data) }),
  put: (path, data) => request(path, { method: "PUT", body: JSON.stringify(data) }),
  patch: (path, data) =>
    request(path, { method: "PATCH", body: data ? JSON.stringify(data) : undefined }),
  delete: (path) => request(path, { method: "DELETE" }),
};
