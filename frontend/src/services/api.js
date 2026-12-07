import { friendlyValidationMessage } from "../utils/validationMessages.js";

// E01: by default calls /api on the frontend itself (Vite proxy in dev, nginx
// in production). VITE_API_URL still allows pointing to another API.
const BASE_URL = import.meta.env.VITE_API_URL || "/api";

// Login (phase 1C, docs/accounts-and-login/04-phases-1b-1c-execution-log.md):
// - the session cookie (httpOnly) goes along with every request (credentials);
// - the X-Requested-With header is part of the API's anti-CSRF protection (SEC-05);
// - a 401 outside the /auth routes notifies AuthContext, which opens "Your session has
//   expired" over the page, without losing what was typed (UC-06);
// - the admin picks "Everyone / Only mine": the lists of ideas, plannings and
//   cycles get ?scope=mine (the API ignores the parameter for members).
const CSRF_HEADERS = { "X-Requested-With": "BankOfIdeas" };
const SCOPED_LISTS = new Set(["/ideas/", "/planning/", "/cycle/"]);

let unauthorizedHandler = null;
let mutationListener = null;
// Event fired on window after each successful write (detail: { method, path, data }).
export const APP_WRITE_EVENT = "boi:write";
let listScope = "all";
// Interface language, sent as Accept-Language so the API answers its messages in it
// (docs/translation/01-analysis-plan-and-execution.md, decision L-3). Set by src/i18n/index.js.
let apiLanguage = "en";

export function setApiLanguage(language) {
  apiLanguage = language || "en";
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setListScope(scope) {
  listScope = scope === "mine" ? "mine" : "all";
}

// Current list scope: part of the cache key (services/queries.js).
export function getListScope() {
  return listScope;
}

// Notified after every successful write; the cache uses it to mark the
// lists as stale (queryClient.js). /auth calls don't change the lists
// (login, logout, password, tour progress...), except editing the profile (PUT
// /auth/me), which may change the name shown as owner.
export function setMutationListener(listener) {
  mutationListener = listener;
}

function changesLists(path, method) {
  if (method === "GET") return false;
  if (!path.startsWith("/auth")) return true;
  return path === "/auth/me" && method === "PUT";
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

// An explicit `scope` (the cache passes its key's) takes precedence over the one chosen on screen.
function withScope(path, method, scope = listScope) {
  if (method !== "GET" || scope !== "mine" || !SCOPED_LISTS.has(path)) return path;
  return `${path}?scope=mine`;
}

// options: the fetch ones (method, body, headers, signal) and, for lists, `scope`.
// (The list cache doesn't pass `signal` on purpose: see services/queries.js.)
async function request(path, options = {}) {
  const { scope, ...fetchOptions } = options;
  const method = (fetchOptions.method || "GET").toUpperCase();
  const res = await fetch(`${BASE_URL}${withScope(path, method, scope)}`, {
    ...fetchOptions,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": apiLanguage,
      ...CSRF_HEADERS,
      ...fetchOptions.headers,
    },
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // response wasn't JSON, keep statusText
    }

    // A 401 on a public login route (or on the initial /auth/me check) is expected;
    // on any other, including Profile (PUT /auth/me, password change), the session expired.
    if (res.status === 401 && unauthorizedHandler && !isPublicAuthCall(path, method)) {
      unauthorizedHandler();
    }

    // FastAPI sends 422 validation errors as a list of { loc, msg }.
    let message;
    if (typeof detail === "string") {
      message = detail.replace(/^Value error, /, "");
    } else if (Array.isArray(detail)) {
      message = detail.map(friendlyValidationMessage).join(" ");
    } else {
      message = detail?.message || JSON.stringify(detail);
    }

    // status/detail stay on the error for whoever needs to handle structured 409/422
    // (e.g. date confirmation and due date conflicts in Cycles).
    const error = new Error(message);
    error.status = res.status;
    error.detail = detail;
    throw error;
  }

  if (mutationListener && changesLists(path, method)) mutationListener();

  const data = res.status === 204 ? null : await res.json();
  // Successful write: the guided tours listen to it to move on when the person does the
  // step themselves (e.g. "Your turn: press Save"). See components/onboarding/tours.js.
  if (method !== "GET" && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(APP_WRITE_EVENT, { detail: { method, path, data } }));
  }
  return data;
}

export const api = {
  get: (path, options) => request(path, options),
  post: (path, data) => request(path, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data) }),
  put: (path, data) => request(path, { method: "PUT", body: JSON.stringify(data) }),
  patch: (path, data) =>
    request(path, { method: "PATCH", body: data ? JSON.stringify(data) : undefined }),
  delete: (path) => request(path, { method: "DELETE" }),
};
