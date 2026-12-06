import { api } from "./api";

export const checklistApi = {
  // Accepts an object payload, e.g. { description, due_date }, or stays backward compatible
  addChecklistItem: (planningId, payload) => {
    const body = typeof payload === "string" ? { description: payload } : payload;
    return api.post(`/planning/${planningId}/checklist`, body);
  },
  toggleChecklistItem: (planningId, itemId) =>
    api.patch(`/planning/${planningId}/checklist/${itemId}/toggle`),
  updateChecklistItem: (planningId, itemId, payload) => {
    const body = typeof payload === "string" ? { description: payload } : payload;
    return api.put(`/planning/${planningId}/checklist/${itemId}`, body);
  },
  deleteChecklistItem: (planningId, itemId) =>
    api.delete(`/planning/${planningId}/checklist/${itemId}`),
};