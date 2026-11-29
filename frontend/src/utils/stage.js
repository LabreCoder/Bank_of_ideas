// Escala de maturidade (Etapa 2). É derivada dos status que já existem —
// nada novo é gravado no backend:
//   Draft       ideia sem planning (execution_status "Free")
//   Shaping     planning "Not Started" ou "Under Review"
//   In progress planning "Started" ou "In Development"
//   Shipped     planning "Completed"
//   Archived    planning "Cancelled"
// Ideia inativa não muda de estágio: aparece esmaecida e com a marca "Inactive".
// A interface mostra o estágio por forma + rótulo + ícone, nunca só pela cor.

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

// planningStatus: status do planning da ideia (ou null/undefined se não houver).
export function ideaStage(idea, planningStatus) {
  if (planningStatus) return stageFromPlanningStatus(planningStatus);
  return idea?.execution_status === "In Planning" ? "shaping" : "draft";
}

// Mapa ideaId -> status do planning, a partir da lista de plannings.
export function planningStatusByIdea(plannings = []) {
  const map = new Map();
  for (const p of plannings) {
    const ideaId = p.idea_id ?? p.idea?.id;
    if (ideaId != null) map.set(ideaId, p.status);
  }
  return map;
}

// O status só vale como texto extra enquanto o estágio ainda está "em aberto".
export function showsStatusDetail(stage) {
  return stage === "shaping" || stage === "progress";
}
