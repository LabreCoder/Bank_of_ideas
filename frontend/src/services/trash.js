import { api } from "./api";

// Trash (UX review Phase 3): deleted plannings and cycles for 30 days.
export const trashApi = {
  list: () => api.get("/trash/"),
  restore: (id) => api.post(`/trash/${id}/restore`),
  deleteForever: (id) => api.delete(`/trash/${id}`),
  // The toasts' "Undo" right after a delete: the newest trash item for that planning / cycle.
  restoreLatest: async (kind, originalId) => {
    const items = await api.get("/trash/");
    const item = (items || []).find((i) => i.kind === kind && i.original_id === originalId);
    if (!item) throw new Error("not found");
    return api.post(`/trash/${item.id}/restore`);
  },
};
