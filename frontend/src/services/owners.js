import { api } from "./api";

export const ownersApi = {
  list: (options) => api.get("/owner/", options),
  create: (payload) => api.post("/owner/", payload),
  update: (id, payload) => api.put(`/owner/${id}`, payload),
  delete: (id) => api.delete(`/owner/${id}`),
};