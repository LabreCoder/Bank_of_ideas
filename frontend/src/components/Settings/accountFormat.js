import { APP_LOCALE, formatLongDate } from "../../utils/dateFormat";

// Datas das contas e do log de segurança (Settings → Profile / Users).

// "Jan 05, 2026, 2:30 PM" — instantes (último login, eventos do log).
export function formatDateTime(value, fallback = "Never") {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString(APP_LOCALE, {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// "January 05, 2026" — "Member since".
export function formatMemberSince(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatLongDate(value, "—");
  return date.toLocaleDateString(APP_LOCALE, { month: "long", day: "2-digit", year: "numeric" });
}

export function roleLabel(role) {
  return role === "admin" ? "Admin" : "Member";
}

// Cores do status da conta (mesmos tokens de status do resto do app).
export const ACCOUNT_STATUS_TONES = {
  Active: "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
  Invited: "bg-status-blue-bg text-status-blue-fg border-status-blue-border",
  "Invitation expired": "bg-status-amber-bg text-status-amber-fg border-status-amber-border",
  Locked: "bg-status-red-bg text-status-red-fg border-status-red-border",
  Deactivated: "bg-ui-surface-2 text-ui-text-secondary border-ui-border",
};
