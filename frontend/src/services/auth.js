import { api } from "./api";

// Login and the user's own account (/auth). docs/accounts-and-login/01-use-case-specification.md UC-01..UC-10.
export const authApi = {
  status: () => api.get("/auth/status"),
  login: (email, password, remember) => api.post("/auth/login", { email, password, remember }),
  logout: () => api.post("/auth/logout"),
  logoutAll: () => api.post("/auth/logout-all"),
  me: () => api.get("/auth/me"),
  updateMe: (payload) => api.put("/auth/me", payload),
  // Interface language of the account ("en" / "pt-BR"); a preference, not logged.
  setLanguage: (language) => api.put("/auth/me/language", { language }),
  changePassword: (payload) => api.post("/auth/me/password", payload),
  checkToken: (token, purpose) => api.post("/auth/token/check", { token, purpose }),
  acceptInvite: (payload) => api.post("/auth/accept-invite", payload),
  resetPassword: (payload) => api.post("/auth/reset-password", payload),
};
