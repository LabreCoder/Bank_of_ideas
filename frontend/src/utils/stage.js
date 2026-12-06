// Maturity scale (Stage 2). It is derived from the statuses that already exist —
// nothing new is stored in the backend:
//   Draft       idea without planning (execution_status "Free")
//   Shaping     planning "Not Started" or "Under Review"
//   In progress planning "Started" or "In Development"
//   Shipped     planning "Completed"
//   Archived    planning "Cancelled"
// An inactive idea doesn't change stage: it appears faded and with the "Inactive" mark.
// The interface shows the stage by shape + label + icon, never by color alone.

export const STAGES = {
  draft: { label: "Draft", level: 1 },
  shaping: { label: "Shaping", level: 2 },
  progress: { label: "In progress", level: 3 },
  shipped: { label: "Shipped", level: 4 },
  archived: { label: "Archived", level: 0 },
};

export const STAGE_ORDER = ["draft", "shaping", "progress", "shipped", "archived"];

const STAGE_BY_PLANNING_STATUS = {
  "Not Started": "shaping",
  "Under Review": "shaping",
  Started: "progress",
  "In Development": "progress",
  Completed: "shipped",
  Cancelled: "archived",
};

export function stageFromPlanningStatus(status) {
  return STAGE_BY_PLANNING_STATUS[status] || "shaping";
}

// planningStatus: status of the idea's planning (or null/undefined if there is none).
export function ideaStage(idea, planningStatus) {
  if (planningStatus) return stageFromPlanningStatus(planningStatus);
  return idea?.execution_status === "In Planning" ? "shaping" : "draft";
}

// Map ideaId -> planning status, built from the plannings list.
export function planningStatusByIdea(plannings = []) {
  const map = new Map();
  for (const p of plannings) {
    const ideaId = p.idea_id ?? p.idea?.id;
    if (ideaId != null) map.set(ideaId, p.status);
  }
  return map;
}

// The status only counts as extra text while the stage is still "open".
export function showsStatusDetail(stage) {
  return stage === "shaping" || stage === "progress";
}
