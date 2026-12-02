import { api } from "./api";

// Gestão de contas pelo admin (/users) e log de segurança (/auth-events).
// docs/auth/CASOS_DE_USO.md UC-02, UC-11..UC-14, UC-20, SEC-10.
export const usersApi = {
  list: () => api.get("/users/"),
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
