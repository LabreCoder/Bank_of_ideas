// Idea status styles (D07) — single source, together with the planning ones
// (utils/planningStatus.js). Before, "In Planning" was amber in IdeaCard and
// indigo in IdeaDetailPanel. Indigo avoids confusion with the amber of
// "In Development" (a planning status).
export { STATUS_FALLBACK_STYLE } from "./planningStatus.js";

export const IDEA_STATUS_STYLES = {
  Free: "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
  "In Planning": "bg-status-indigo-bg text-status-indigo-fg border-status-indigo-border",
};
