import { api } from "./api";

export const categoriesApi = {
  list: (options) => api.get("/category/", options),
  create: (payload) => api.post("/category/", payload),
  update: (id, payload) => api.put(`/category/${id}`, payload),
  delete: (id) => api.delete(`/category/${id}`),
};