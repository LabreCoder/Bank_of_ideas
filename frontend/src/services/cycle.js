import { api } from "./api";

export const cycleApi = {
  list: (options) => api.get("/cycle/", options),
  getById: (id) => api.get(`/cycle/${id}`),
  create: (data) => api.post("/cycle/", data),
  update: (id, data) => api.put(`/cycle/${id}`, data),

  // force was removed: a date conflict now always blocks the
  // update. Resolution is manual — edit the due_date of the conflicting
  // planning, or choose another due_date for the cycle.
  updateDueDate: (id, due_date) => api.patch(`/cycle/${id}/due-date`, { due_date }),

  bindPlanning: (cycleId, planningId, confirmCandidateDueDate = false) =>
    api.post(`/cycle/${cycleId}/bind`, {
      planning_id: Number(planningId),
      confirm_candidate_due_date: confirmCandidateDueDate,
    }),
  unbindPlanning: (cycleId, planningId) =>
    api.delete(`/cycle/${cycleId}/unbind/${planningId}`),
  delete: (id) => api.delete(`/cycle/${id}`),
  // Login (1B/1C, UC-19): "Remove plannings you can't see" e "Assign old cycles" (admin).
  removeHiddenPlannings: (id) => api.delete(`/cycle/${id}/hidden-plannings`),
  assignUnowned: () => api.post("/cycle/assign-unowned"),
};