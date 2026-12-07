import { appLocale, formatLongDate } from "../../utils/dateFormat";
import { tx } from "../../i18n/runtime.js";
import { roleLabel as roleWord } from "../../utils/labels.js";

// Dates for accounts and the security log (Settings → Profile / Users).

// "Jan 05, 2026, 2:30 PM" — instants (last login, log events). Without a date: "Never".
export function formatDateTime(value, fallback = tx("common.states.never")) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString(appLocale(), {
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
  return date.toLocaleDateString(appLocale(), { month: "long", day: "2-digit", year: "numeric" });
}

// Word for an account role (utils/labels.js). Anything that isn't "admin" reads as "Member", as before.
export function roleLabel(role) {
  return roleWord(role === "admin" ? "admin" : "member");
}

// Account status colors (same status tokens as the rest of the app).
export const ACCOUNT_STATUS_TONES = {
  Active: "bg-status-emerald-bg text-status-emerald-fg border-status-emerald-border",
  Invited: "bg-status-blue-bg text-status-blue-fg border-status-blue-border",
  "Invitation expired": "bg-status-amber-bg text-status-amber-fg border-status-amber-border",
  Locked: "bg-status-red-bg text-status-red-fg border-status-red-border",
  Deactivated: "bg-ui-surface-2 text-ui-text-secondary border-ui-border",
};
