import { toLocalDate } from "../../utils/dateFormat";
import { TERMINAL_PLANNING_STATUSES } from "../../utils/planningStatus";
import { tx } from "../../i18n/runtime.js";

// Days overdue for a "YYYY-MM-DD" date (0 if it hasn't passed or doesn't exist).
export function daysLate(dateValue, now = new Date()) {
  const due = toLocalDate(dateValue);
  if (!due) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - due) / 86400000);
  return diff > 0 ? diff : 0;
}

// Planning deadline passed and still open (neither completed nor canceled).
export function isPlanningLate(planning) {
  return !TERMINAL_PLANNING_STATUSES.has(planning.status) && daysLate(planning.due_date) > 0;
}

export function checklistProgress(items = []) {
  const done = items.filter((i) => i.is_done).length;
  return { done, total: items.length };
}

// First pending item (in checklist order).
export function nextUndoneItem(items = []) {
  return items.find((i) => !i.is_done) || null;
}

// "1 day late" / "3 days late".
export function lateLabel(days) {
  return tx("planning.late", { count: days });
}
