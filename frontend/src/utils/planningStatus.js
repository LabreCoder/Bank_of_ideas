// Centralizes what used to be duplicated in PlanningCard.jsx,
// PlanningDetailModal.jsx (removed) and DayIdeasModal.jsx. Single source of the planning statuses
// (also used by the Planning screens and panels). If a new status is ever
// added, only this file changes.
export const PLANNING_STATUS_OPTIONS = [
  "Not Started",
  "Under Review",
  "Started",
  "In Development",
  "Completed",
  "Cancelled",
];

export const PLANNING_STATUS_STYLES = {
  "Not Started": "bg-ui-surface-2 text-ui-text-secondary border-ui-border",
  "Under Review": "bg-status-blue-bg text-status-blue-fg border-status-blue-border",
  "Started": "bg-status-purple-bg text-status-purple-fg border-status-purple-border",
  "In Development": "bg-status-amber-bg text-status-amber-fg border-status-amber-border",
  "Completed": "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
  "Cancelled": "bg-status-rose-bg text-status-rose-fg border-status-rose-border",
};
// Style used when a status is not mapped (D07).
export const STATUS_FALLBACK_STYLE = "bg-ui-surface-2 text-ui-text-secondary border-ui-border";

// Final statuses (mirrors the backend's TERMINAL_PLANNING_STATUSES).
export const TERMINAL_PLANNING_STATUSES = new Set(["Completed", "Cancelled"]);

// UX review (UX-55): a new planning starts open; "Completed" and "Cancelled" are chosen later,
// on the planning page.
export const OPENING_PLANNING_STATUS_OPTIONS = PLANNING_STATUS_OPTIONS.filter((s) => !TERMINAL_PLANNING_STATUSES.has(s));
