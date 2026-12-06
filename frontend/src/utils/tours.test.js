// Tests for the pure tour helpers (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2).
//   docker compose exec frontend npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  TOUR_STATUS,
  boldList,
  fillText,
  resolveRoute,
  routeMatches,
  splitBold,
  stepIndex,
  stepsFor,
  tourForPath,
  tourStatus,
  writeMatches,
} from "./tours.js";

const at = (pathname, search = "") => ({ pathname, search });

test("routes match exactly by default (B-1: the form is not the list)", () => {
  assert.equal(routeMatches("/ideas", at("/ideas")), true);
  assert.equal(routeMatches("/ideas", at("/ideas/")), true);
  assert.equal(routeMatches("/ideas", at("/ideas/new")), false);
  assert.equal(routeMatches("/planning", at("/planning/5")), false);
  assert.equal(routeMatches("/cycle", at("/cycle/3")), false);
  assert.equal(routeMatches("/ideas/new", at("/ideas/new")), true);
});

test("prefix match and any-screen steps", () => {
  assert.equal(routeMatches("/settings", at("/settings/x"), "prefix"), true);
  assert.equal(routeMatches("/settings", at("/settingsx"), "prefix"), false);
  assert.equal(routeMatches(null, at("/anything")), true);
});

test("route parameters match any id but not 'new'", () => {
  assert.equal(routeMatches("/cycle/:first", at("/cycle/7")), true);
  assert.equal(routeMatches("/cycle/:first", at("/cycle/new")), false);
  assert.equal(routeMatches("/cycle/:first", at("/cycle")), false);
});

test("query parameters in the route must match; others are ignored", () => {
  assert.equal(routeMatches("/settings?tab=users", at("/settings", "?tab=users&x=1")), true);
  assert.equal(routeMatches("/settings?tab=users", at("/settings", "?tab=profile")), false);
  // A step on "/settings" (no tab) applies on any tab (B-4).
  assert.equal(routeMatches("/settings", at("/settings", "?tab=sound")), true);
});

const TOURS = [
  { id: "platform", version: 1, steps: [{ id: "P-01" }, { id: "P-02", adminOnly: true }, { id: "P-03" }] },
  { id: "ideas", page: "/ideas", version: 2, steps: [{ id: "I-01" }] },
];

test("'Tour of this page' finds the area by prefix", () => {
  assert.equal(tourForPath(TOURS, "/ideas")?.id, "ideas");
  assert.equal(tourForPath(TOURS, "/ideas/new")?.id, "ideas");
  assert.equal(tourForPath(TOURS, "/ideasx"), null);
  assert.equal(tourForPath(TOURS, "/dashboard"), null);
});

test("admin-only steps are left out for members", () => {
  assert.deepEqual(stepsFor(TOURS[0], true).map((s) => s.id), ["P-01", "P-02", "P-03"]);
  assert.deepEqual(stepsFor(TOURS[0], false).map((s) => s.id), ["P-01", "P-03"]);
  assert.deepEqual(stepsFor(undefined, true), []);
});

test("an unknown saved step counts as the first one (B-5)", () => {
  const steps = stepsFor(TOURS[0], false);
  assert.equal(stepIndex(steps, "P-03"), 1);
  assert.equal(stepIndex(steps, "P-02"), 0); // admin step, account is now a member
  assert.equal(stepIndex(steps, "X-99"), 0);
  assert.equal(stepIndex(steps, null), 0);
});

test("tour status: in progress, done, updated, not started (U-2)", () => {
  const ideas = TOURS[1];
  assert.equal(tourStatus(ideas, { completed: {} }), TOUR_STATUS.notStarted);
  assert.equal(tourStatus(ideas, { completed: { ideas: 2 } }), TOUR_STATUS.done);
  assert.equal(tourStatus(ideas, { completed: { ideas: 1 } }), TOUR_STATUS.updated);
  assert.equal(tourStatus(ideas, { current_tour: "ideas", completed: { ideas: 2 } }), TOUR_STATUS.inProgress);
  assert.equal(tourStatus(ideas, null), TOUR_STATUS.notStarted);
});

test("texts: placeholders, bold and lists", () => {
  assert.equal(fillText("Tabs: {tabs}.", { tabs: "A and B" }), "Tabs: A and B.");
  assert.equal(fillText("Keep {unknown}", {}), "Keep {unknown}");
  assert.deepEqual(splitBold("Press **Save** now"), [{ text: "Press " }, { text: "Save", bold: true }, { text: " now" }]);
  assert.equal(boldList(["A", "B", "C"]), "**A**, **B** and **C**");
  assert.equal(boldList(["A"]), "**A**");
});

test("learn by doing: the write the step waits for", () => {
  const practice = { write: { method: "POST", path: "/ideas" } };
  assert.equal(writeMatches(practice, { method: "POST", path: "/ideas/" }), true);
  assert.equal(writeMatches(practice, { method: "POST", path: "/ideas/?scope=mine" }), true);
  assert.equal(writeMatches(practice, { method: "PUT", path: "/ideas/3" }), false);
  assert.equal(writeMatches(practice, { method: "POST", path: "/ideas/3/deactivate" }), false);
  assert.equal(writeMatches({}, { method: "POST", path: "/ideas" }), false);
});

test("':first' routes use the id, or the fallback route", () => {
  const step = { route: "/cycle/:cycle", fallbackRoute: "/cycle" };
  assert.equal(resolveRoute(step, { cycle: 7 }), "/cycle/7");
  assert.equal(resolveRoute(step, {}), "/cycle");
  assert.equal(resolveRoute({ route: "/ideas" }), "/ideas");
  assert.equal(resolveRoute({ route: null }), null);
});
