import { api } from "./api";

// Account management by the admin (/users) and security log (/auth-events).
// docs/accounts-and-login/01-use-case-specification.md UC-02, UC-11..UC-14, UC-20, SEC-10.
export const usersApi = {
  list: (options) => api.get("/users/", options),
  invite: (payload) => api.post("/users/", payload),
  update: (id, payload) => api.put(`/users/${id}`, payload),
  remove: (id) => api.delete(`/users/${id}`),
  deactivate: (id) => api.post(`/users/${id}/deactivate`),
  reactivate: (id) => api.post(`/users/${id}/reactivate`),
  anonymize: (id) => api.post(`/users/${id}/anonymize`),
  resetLink: (id) => api.post(`/users/${id}/reset-link`),
  inviteLink: (id) => api.post(`/users/${id}/invite-link`),
  unlock: (id) => api.post(`/users/${id}/unlock`),
  events: (limit = 100) => api.get(`/auth-events/?limit=${limit}`),
};
