// Pure helpers of the guided tours (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2).
// No React, no DOM: tested with Node's test runner (utils/tours.test.js).
import { tx } from "../i18n/runtime.js";

// "/ideas?tab=x" -> { path: "/ideas", query: URLSearchParams }
function splitRoute(route) {
  const [path, query = ""] = route.split("?");
  return { path, query: new URLSearchParams(query) };
}

const trim = (path) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

// Does the screen at `location` ({ pathname, search }) show the step's `route`?
// - Exact by default: "/ideas" is not "/ideas/new" (that route shows the form in place of
//   the list; before, a prefix match left the tour on the wrong screen — B-1).
// - match "prefix": also on child screens ("/settings" on "/settings/anything").
// - ":param" segments match any value except "new" ("/cycle/:first" is "/cycle/7").
// - Query parameters in the route must be present with the same value; others are ignored.
// - route null: the step applies on any screen.
export function routeMatches(route, location, match = "exact") {
  if (!route) return true;
  const { path, query } = splitRoute(route);
  const want = trim(path).split("/");
  const have = trim(location.pathname || "/").split("/");
  if (have.length < want.length || (match !== "prefix" && have.length !== want.length)) return false;
  const pathOk = want.every((seg, i) => (seg.startsWith(":") ? Boolean(have[i]) && have[i] !== "new" : seg === have[i]));
  if (!pathOk) return false;
  const params = new URLSearchParams(location.search || "");
  return [...query.entries()].every(([k, v]) => params.get(k) === v);
}

// Tour of the area the person is in ("Tour of this page"): by path prefix, so the form and
// detail screens of an area also offer that area's tour.
export function tourForPath(tours, pathname) {
  return tours.find((t) => t.page && (pathname === t.page || pathname.startsWith(`${t.page}/`))) || null;
}

// Steps of a tour for the account's role (admin-only steps are left out for members).
export function stepsFor(tour, isAdmin) {
  if (!tour) return [];
  return tour.steps.filter((s) => isAdmin || !s.adminOnly);
}

// Position of the saved step; a step that no longer exists (renamed, or from another role)
// counts as the first one, so the tour never becomes "open but invisible" (B-5).
export function stepIndex(steps, stepId) {
  const i = steps.findIndex((s) => s.id === stepId);
  return i >= 0 ? i : 0;
}

export const TOUR_STATUS = {
  notStarted: "Not started",
  inProgress: "In progress",
  done: "Done",
  updated: "Updated",
};

// Status of a tour for the person (decision U-2):
// - In progress: it is the open tour or the one closed midway;
// - Done: completed in the current version;
// - Updated: completed in an older version (its content changed since);
// - Not started: never completed.
export function tourStatus(tour, data) {
  if (!tour || !data) return TOUR_STATUS.notStarted;
  if (data.current_tour === tour.id) return TOUR_STATUS.inProgress;
  const completed = data.completed?.[tour.id];
  if (!completed) return TOUR_STATUS.notStarted;
  return completed >= tour.version ? TOUR_STATUS.done : TOUR_STATUS.updated;
}

// Replaces {name} in a text with vars[name] (lists of areas and tabs come from the code).
export function fillText(text, vars = {}) {
  return (text || "").replace(/\{(\w+)\}/g, (all, name) => (name in vars ? vars[name] : all));
}

// "Use **Save** now" -> [{ text: "Use " }, { text: "Save", bold: true }, { text: " now" }]
export function splitBold(text) {
  return (text || "")
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) => (part.startsWith("**") && part.endsWith("**") ? { text: part.slice(2, -2), bold: true } : { text: part }));
}

// "Dashboard", "Ideas" and "Cycles" -> "**Dashboard**, **Ideas** and **Cycles**" ("e" in Portuguese)
export function boldList(labels) {
  const items = labels.map((l) => `**${l}**`);
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${tx("tours.list.and")} ${items[items.length - 1]}`;
}

// Did a successful write ({ method, path }) do what a "learn by doing" step waits for?
// practice.write = { method: "POST", path: "/ideas" } (trailing slash and query ignored).
export function writeMatches(practice, detail) {
  if (!practice?.write || !detail) return false;
  const path = trim((detail.path || "").split("?")[0]);
  return detail.method === practice.write.method && path === trim(practice.write.path);
}

// Route of a step with ":first" filled in (e.g. "/cycle/:first" -> "/cycle/7").
// With no id, uses the step's fallback route (e.g. the list), or null.
export function resolveRoute(step, ids = {}) {
  if (!step?.route || !step.route.includes(":")) return step?.route ?? null;
  let missing = false;
  const route = step.route.replace(/:(\w+)/g, (all, name) => {
    const id = ids[name];
    if (id == null) missing = true;
    return id;
  });
  return missing ? step.fallbackRoute ?? null : route;
}
