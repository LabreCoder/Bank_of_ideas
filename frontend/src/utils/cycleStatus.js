// Cycle status styles (single source) and cycle time labels.
// The styles are keyed by the status VALUE (English, as data); the words shown come from
// src/utils/labels.js (cycleStatusLabel, overdueLabel) and the "cycles" translation texts.
import { formatShortDate, toLocalDate } from "./dateFormat.js";
import { tx } from "../i18n/runtime.js";
export { STATUS_FALLBACK_STYLE } from "./planningStatus.js";

export const CYCLE_STATUS_STYLES = {
  "Waiting Start": "bg-ui-surface-2 text-ui-text-secondary border-ui-border",
  "In Progress": "bg-status-amber-bg text-status-amber-fg border-status-amber-border",
  Finished: "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
};

// D09: derived indicator `is_overdue` (end date has passed and the cycle is not
// "Finished"). It is not a 4th status — it appears next to the status (word: overdueLabel()).
export const CYCLE_OVERDUE_STYLE = "bg-status-red-bg text-status-red-fg border-status-red-border";

// ---------- Stage 2: cycle time ----------

export function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

const DAY_MS = 86400000;

// Whole days from `from` to `to` (local dates, no timezone/daylight-saving effect).
export function daysBetween(from, to) {
  return Math.round((to - from) / DAY_MS);
}

// "6 days left" / "ends today" / "starts in 3 days" / "ended Aug 31".
export function cycleTimeLabel(cycle) {
  const today = startOfToday();
  const end = toLocalDate(cycle.due_date);
  const start = toLocalDate(cycle.start_date);
  if (cycle.status === "Finished") {
    return end ? tx("cycles.time.ended", { date: formatShortDate(cycle.due_date) }) : tx("cycles.time.finished");
  }
  if (cycle.status === "Waiting Start" && start) {
    const n = daysBetween(today, start);
    if (n > 0) return tx("cycles.time.startsIn", { count: n });
    if (n === 0) return tx("cycles.time.startsToday");
    // UX review (UX-46): the status comes from the plannings (D09), so a cycle can still be
    // "Waiting Start" after its start date. It no longer says "starts today": if the end has
    // passed it falls through to "N days overdue" below, otherwise it says how long ago it started.
    if (!end || daysBetween(today, end) >= 0) return tx("cycles.time.startedAgo", { count: -n });
  }
  if (!end) return tx("cycles.time.noEndDate");
  const n = daysBetween(today, end);
  if (n < 0) return tx("cycles.time.overdue", { count: Math.abs(n) });
  if (n === 0) return tx("cycles.time.endsToday");
  return tx("cycles.time.left", { count: n });
}

// Page subtitle: "<active cycle> ends in 6 days · 62% done".
export function cycleSubtitle(cycles) {
  const active = cycles.find((c) => c.status === "In Progress");
  if (!active) return tx("cycles.subtitle.none");
  const pct = Math.round(active.progress_percentage || 0);
  const end = toLocalDate(active.due_date);
  let when = tx("cycles.subtitle.noEndDate");
  if (end) {
    const n = daysBetween(startOfToday(), end);
    if (n < 0) when = tx("cycles.subtitle.endedAgo", { count: Math.abs(n) });
    else if (n === 0) when = tx("cycles.subtitle.endsToday");
    else when = tx("cycles.subtitle.endsIn", { count: n });
  }
  return tx("cycles.subtitle.line", { name: active.name, when, pct });
}

export function cyclePeriodLabel(cycle) {
  return `${formatShortDate(cycle.start_date)} – ${cycle.due_date ? formatShortDate(cycle.due_date) : tx("cycles.time.noEndDate")}`;
}
