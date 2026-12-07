// Pure filter/sort logic for the Cycles page.
//
// Dates arrive as "YYYY-MM-DD". Comparisons are done by string (lexicographic
// order == chronological order in this format), avoiding `new Date(str)`,
// which parses as UTC and can shift a day in Brazil (UTC-3).
//
// The statuses are data (English values, shown through cycleStatusLabel in src/utils/labels.js);
// the option words are translation keys (`labelKey`, "cycles" texts), shown with t().

export const CYCLE_STATUSES = ["Waiting Start", "In Progress", "Finished"];

export const DEADLINE_OPTIONS = [
  { value: "", labelKey: "cycles.filters.deadlineAny" },
  { value: "overdue", labelKey: "cycles.filters.deadlineOverdue" },
  { value: "next7", labelKey: "cycles.filters.deadlineNext7" },
  { value: "next30", labelKey: "cycles.filters.deadlineNext30" },
  { value: "noDeadline", labelKey: "cycles.filters.deadlineNone" },
];

export const SORT_OPTIONS = [
  { value: "start_date", labelKey: "cycles.filters.sortStartDate" },
  { value: "due_date", labelKey: "cycles.filters.sortDueDate" },
  { value: "name", labelKey: "cycles.filters.sortName" },
  { value: "progress", labelKey: "cycles.filters.sortProgress" },
];

export const DEFAULT_CYCLE_FILTERS = {
  search: "",
  statuses: [],
  deadline: "",
  rangeFrom: "",
  rangeTo: "",
  ideaQuery: "",
  sortBy: "start_date",
  sortDir: "asc",
};

function normalize(text) {
  return (text || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayIso(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return toIsoDate(date);
}

function matchesDeadline(cycle, deadline) {
  if (!deadline) return true;
  if (deadline === "noDeadline") return !cycle.due_date;

  // The other presets only make sense for cycles that are still open.
  if (!cycle.due_date || cycle.status === "Finished") return false;

  const today = todayIso();
  if (deadline === "overdue") return cycle.due_date < today;
  if (deadline === "next7") {
    return cycle.due_date >= today && cycle.due_date <= todayIso(7);
  }
  if (deadline === "next30") {
    return cycle.due_date >= today && cycle.due_date <= todayIso(30);
  }
  return true;
}

// Intersection between the cycle's [start_date, due_date] and [rangeFrom, rangeTo].
// A cycle without due_date is treated as an interval open on the right.
function matchesRange(cycle, rangeFrom, rangeTo) {
  if (rangeTo && cycle.start_date > rangeTo) return false;
  if (rangeFrom && cycle.due_date && cycle.due_date < rangeFrom) return false;
  return true;
}

function matchesIdea(cycle, ideaQuery) {
  const query = normalize(ideaQuery);
  if (!query) return true;
  return (cycle.plannings || []).some((p) =>
    normalize(p.idea?.name).includes(query)
  );
}

function compareBy(sortBy) {
  switch (sortBy) {
    case "name":
      return (a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
    case "progress":
      return (a, b) => a.progress_percentage - b.progress_percentage;
    case "due_date":
      // No due date always last, regardless of direction (handled in applyCycleFilters).
      return (a, b) => a.due_date.localeCompare(b.due_date);
    case "start_date":
    default:
      return (a, b) => a.start_date.localeCompare(b.start_date);
  }
}

export function applyCycleFilters(cycles, filters) {
  const search = normalize(filters.search);

  const filtered = cycles.filter((cycle) => {
    if (search) {
      const haystack = `${normalize(cycle.name)} ${normalize(cycle.description)}`;
      if (!haystack.includes(search)) return false;
    }
    if (filters.statuses.length > 0 && !filters.statuses.includes(cycle.status)) {
      return false;
    }
    return (
      matchesDeadline(cycle, filters.deadline) &&
      matchesRange(cycle, filters.rangeFrom, filters.rangeTo) &&
      matchesIdea(cycle, filters.ideaQuery)
    );
  });

  const direction = filters.sortDir === "desc" ? -1 : 1;
  const compare = compareBy(filters.sortBy);

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === "due_date") {
      if (!a.due_date && !b.due_date) return 0;
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
    }
    return compare(a, b) * direction;
  });
}

// How many filters are active (a non-default sort also counts).
// Status is not included: it is chosen through the tabs, as on the other pages.
export function countActiveFilters(filters) {
  let count = 0;
  if (filters.search.trim()) count += 1;
  if (filters.deadline) count += 1;
  if (filters.rangeFrom || filters.rangeTo) count += 1;
  if (filters.ideaQuery.trim()) count += 1;
  if (
    filters.sortBy !== DEFAULT_CYCLE_FILTERS.sortBy ||
    filters.sortDir !== DEFAULT_CYCLE_FILTERS.sortDir
  ) {
    count += 1;
  }
  return count;
}
