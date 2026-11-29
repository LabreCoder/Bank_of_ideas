import { toLocalDate } from "../../utils/dateFormat";
import { TERMINAL_PLANNING_STATUSES } from "../../utils/planningStatus";

// Dias de atraso de uma data "YYYY-MM-DD" (0 se não passou ou não existe).
export function daysLate(dateValue, now = new Date()) {
  const due = toLocalDate(dateValue);
  if (!due) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - due) / 86400000);
  return diff > 0 ? diff : 0;
}

// Prazo do planning vencido e ainda em aberto (nem concluído nem cancelado).
export function isPlanningLate(planning) {
  return !TERMINAL_PLANNING_STATUSES.has(planning.status) && daysLate(planning.due_date) > 0;
}

export function checklistProgress(items = []) {
  const done = items.filter((i) => i.is_done).length;
  return { done, total: items.length };
}

// Primeiro item pendente (na ordem do checklist).
export function nextUndoneItem(items = []) {
  return items.find((i) => !i.is_done) || null;
}

export function lateLabel(days) {
  return `${days} day${days === 1 ? "" : "s"} late`;
}
