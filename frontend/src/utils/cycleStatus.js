// Estilos de status de ciclo (fonte única) e rótulos de tempo do ciclo.
import { formatShortDate, toLocalDate } from "./dateFormat.js";
export { STATUS_FALLBACK_STYLE } from "./planningStatus.js";

export const CYCLE_STATUS_STYLES = {
  "Waiting Start": "bg-ui-surface-2 text-ui-text-secondary border-ui-border",
  "In Progress": "bg-status-amber-bg text-status-amber-fg border-status-amber-border",
  Finished: "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
};

// D09: indicador derivado `is_overdue` (data final passou e o ciclo não está
// "Finished"). Não é um 4º status — aparece ao lado do status.
export const CYCLE_OVERDUE_STYLE = "bg-status-red-bg text-status-red-fg border-status-red-border";
export const CYCLE_OVERDUE_LABEL = "Overdue";

// ---------- Etapa 2: tempo do ciclo ----------

export function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

const DAY_MS = 86400000;

// Dias inteiros de `from` até `to` (datas locais, sem efeito de fuso/horário de verão).
export function daysBetween(from, to) {
  return Math.round((to - from) / DAY_MS);
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

// "6 days left" / "ends today" / "starts in 3 days" / "ended Aug 31".
export function cycleTimeLabel(cycle) {
  const today = startOfToday();
  const end = toLocalDate(cycle.due_date);
  const start = toLocalDate(cycle.start_date);
  if (cycle.status === "Finished") {
    return end ? `ended ${formatShortDate(cycle.due_date)}` : "finished";
  }
  if (cycle.status === "Waiting Start" && start) {
    const n = daysBetween(today, start);
    return n <= 0 ? "starts today" : `starts in ${plural(n, "day")}`;
  }
  if (!end) return "no end date";
  const n = daysBetween(today, end);
  if (n < 0) return `${plural(Math.abs(n), "day")} overdue`;
  if (n === 0) return "ends today";
  return `${plural(n, "day")} left`;
}

// Subtítulo da página: "<ciclo ativo> ends in 6 days · 62% done".
export function cycleSubtitle(cycles) {
  const active = cycles.find((c) => c.status === "In Progress");
  if (!active) return "No cycle in progress";
  const pct = Math.round(active.progress_percentage || 0);
  const end = toLocalDate(active.due_date);
  let when = "has no end date";
  if (end) {
    const n = daysBetween(startOfToday(), end);
    if (n < 0) when = `ended ${plural(Math.abs(n), "day")} ago`;
    else if (n === 0) when = "ends today";
    else when = `ends in ${plural(n, "day")}`;
  }
  return `${active.name} ${when} · ${pct}% done`;
}

export function cyclePeriodLabel(cycle) {
  return `${formatShortDate(cycle.start_date)} – ${cycle.due_date ? formatShortDate(cycle.due_date) : "no end date"}`;
}
