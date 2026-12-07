// Centralized date formatting (D05).
//
// Every date shown in the interface goes through here, in the interface locale: "en-US" or
// "pt-BR", following the language chosen (docs/translation/01-analysis-plan-and-execution.md).
// appLocale() is read at each call, so a language change shows up on the next render.
import { appLocale, tx } from "../i18n/runtime.js";

export { appLocale };

// "No due date" in the interface language.
export function noDueDateLabel() {
  return tx("common.dates.noDueDate");
}

// "YYYY-MM-DD" -> local Date. Never use `new Date("2026-07-10")` directly:
// that is UTC midnight and can "go back" a day in negative timezones (Brazil, UTC-3).
export function toLocalDate(value) {
  if (value instanceof Date) return value;
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function formatDate(value, options, fallback = "") {
  const date = toLocalDate(value);
  return date ? date.toLocaleDateString(appLocale(), options) : fallback;
}

// "Aug 31" — short deadlines (cards, table, checklist).
export function formatShortDate(value, fallback = noDueDateLabel()) {
  return formatDate(value, { month: "short", day: "2-digit" }, fallback);
}

// "Aug 31, 2026" — compact full dates (planning start/end).
export function formatMediumDate(value, fallback = "--") {
  return formatDate(value, { month: "short", day: "2-digit", year: "numeric" }, fallback);
}

// "August 31, 2026"
export function formatLongDate(value, fallback = "") {
  return formatDate(value, { month: "long", day: "2-digit", year: "numeric" }, fallback);
}

// "Monday, August 31, 2026"
export function formatFullDate(value, fallback = "") {
  return formatDate(
    value,
    { weekday: "long", month: "long", day: "2-digit", year: "numeric" },
    fallback
  );
}

// "Mon" / "Monday"
export function formatWeekday(value, style = "short") {
  return formatDate(value, { weekday: style });
}

// "August 2026" / "Aug 26"
export function formatMonthYear(value, { month = "long", year = "numeric" } = {}) {
  return formatDate(value, { month, year });
}

// Weekday labels starting on Sunday (index = Date#getDay()).
export function getWeekdayLabels(style = "short") {
  // 2026-11-01 is a Sunday.
  return Array.from({ length: 7 }, (_, i) => formatWeekday(new Date(2026, 10, 1 + i), style));
}

// Month names (index = Date#getMonth()).
export function getMonthLabels(style = "long") {
  return Array.from({ length: 12 }, (_, i) => formatDate(new Date(2026, i, 1), { month: style }));
}
