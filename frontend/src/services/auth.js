import { api } from "./api";

// Login e a própria conta (/auth). docs/auth/CASOS_DE_USO.md UC-01..UC-10.
export const authApi = {
  status: () => api.get("/auth/status"),
  login: (email, password, remember) => api.post("/auth/login", { email, password, remember }),
  logout: () => api.post("/auth/logout"),
  logoutAll: () => api.post("/auth/logout-all"),
  me: () => api.get("/auth/me"),
  updateMe: (payload) => api.put("/auth/me", payload),
  changePassword: (payload) => api.post("/auth/me/password", payload),
  checkToken: (token, purpose) => api.post("/auth/token/check", { token, purpose }),
  acceptInvite: (payload) => api.post("/auth/accept-invite", payload),
  resetPassword: (payload) => api.post("/auth/reset-password", payload),
};
