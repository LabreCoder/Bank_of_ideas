// Pure date functions for the calendar.
//
// Worth studying (it's the most common bug in JS calendars):
// `new Date("2026-07-10")` is parsed as UTC midnight. In
// negative timezones (like Brazil, UTC-3), that can "go back" to the
// previous day when displayed locally. That's why we NEVER use `new Date(string)`
// directly here — we always split the string into year/month/day and build the
// date manually with `new Date(year, month, day)`, which is always local.

import {
  formatLongDate,
  formatMediumDate,
  formatMonthYear,
  formatShortDate,
  getMonthLabels,
  getWeekdayLabels,
} from "./dateFormat.js";

export function dateKeyToLocalDate(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function localDateToKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function getStartOfWeek(date) {
  const base = startOfDay(date);
  const weekday = base.getDay(); // 0 = Sunday
  return addDays(base, -weekday);
}

export function getWeekDates(anchorDate) {
  const start = getStartOfWeek(anchorDate);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function shiftAnchorDate(anchorDate, view, direction) {
  if (view === "day") return addDays(anchorDate, direction);
  if (view === "week") return addDays(anchorDate, direction * 7);

  // Month view: `setMonth` on day 29–31 overflows into the next month
  // (Jan 31 + 1 month = Mar 3). We build the date in the target month and clamp the
  // day to that month's last day, keeping the day when it exists (useful when
  // going back to the day/week views).
  const year = anchorDate.getFullYear();
  const targetMonth = anchorDate.getMonth() + direction;
  const lastDayOfTarget = new Date(year, targetMonth + 1, 0).getDate();
  return new Date(year, targetMonth, Math.min(anchorDate.getDate(), lastDayOfTarget));
}

export function getPeriodLabel(anchorDate, view) {
  if (view === "day") return formatLongDate(anchorDate);

  if (view === "week") {
    const weekDates = getWeekDates(anchorDate);
    return `${formatShortDate(weekDates[0])} - ${formatMediumDate(weekDates[6])}`;
  }

  return formatMonthYear(anchorDate);
}

// Builds the matrix of weeks (arrays of 7 days) for the given month, including
// days from the previous/next month to complete the weeks — the standard for
// any grid calendar.
export function getMonthMatrix(year, month) {
  const firstDayOfMonth = new Date(year, month, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0 = domingo

  const gridStart = new Date(year, month, 1 - startWeekday);

  const weeks = [];
  let cursor = new Date(gridStart);

  // 6 weeks cover any possible month (including a leap-year February
  // falling on a bad week).
  for (let week = 0; week < 6; week++) {
    const days = [];
    for (let day = 0; day < 7; day++) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(days);
  }
  return weeks;
}

export function isSameMonth(date, year, month) {
  return date.getFullYear() === year && date.getMonth() === month;
}

export function isToday(date) {
  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

// Labels in the interface locale (appLocale() in dateFormat.js). Functions, not constants:
// a constant would be computed once, in the language of the first load.
export function weekdayLabels() {
  return getWeekdayLabels("short");
}

// One-letter weekday initials ("S M T W T F S" / "D S T Q Q S S"), for narrow grids.
export function weekdayInitials() {
  return getWeekdayLabels("narrow");
}

export function monthLabels() {
  return getMonthLabels("long");
}