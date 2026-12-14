// C06 — every Dashboard block uses the same set (no inactive ideas).
//   docker compose exec frontend npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CYCLE_FILTER_ALL,
  CYCLE_FILTER_NONE,
  buildCategoryBalance,
  buildFunnel,
  buildKpis,
  buildProjectRows,
  filterByCycle,
  getUpcomingDays,
} from "./dashboardMetrics.js";
import { localDateToKey } from "./calendar.js";

const today = new Date(2026, 10, 7);
const todayKey = localDateToKey(today);

const category = { id: 1, name: "Dev" };
const activeIdea = { id: 1, name: "Ativa", is_active: true, category };
const inactiveIdea = { id: 2, name: "Inativa", is_active: false, category };

const planning = (id, idea, items) => ({
  id,
  idea: { id: idea.id, name: idea.name, is_active: idea.is_active },
  status: "Started",
  due_date: todayKey,
  checklist_items: items,
});

const ideas = [activeIdea, inactiveIdea];
const plannings = [
  planning(10, activeIdea, [{ id: 1, is_done: true, position: 0, description: "a" }]),
  planning(20, inactiveIdea, [
    { id: 2, is_done: false, position: 0, description: "b" },
    { id: 3, is_done: false, position: 1, description: "c" },
  ]),
];
const cycles = [{ id: 5, plannings: [{ id: 20 }] }];

function dashboard(cycleFilter) {
  const scoped = filterByCycle(ideas, plannings, cycles, cycleFilter);
  const funnel = buildFunnel(scoped.ideas, scoped.plannings);
  const categoryRows = buildCategoryBalance(scoped.ideas, [category]);
  const upcoming = getUpcomingDays(scoped.plannings, today);
  const kpis = buildKpis(funnel, scoped.plannings, categoryRows, upcoming);
  const rows = buildProjectRows(scoped.plannings, new Map(ideas.map((i) => [i.id, i])));
  return { scoped, funnel, kpis, rows, upcoming };
}

test("inactive ideas and their plannings are excluded from every block", () => {
  const { scoped, funnel, kpis, rows, upcoming } = dashboard(CYCLE_FILTER_ALL);
  assert.deepEqual(scoped.ideas.map((i) => i.id), [1]);
  assert.deepEqual(scoped.plannings.map((p) => p.id), [10]);
  assert.equal(funnel.total, 1);
  assert.deepEqual(rows.map((r) => r.planning.id), [10]); // "Projects" table
  assert.deepEqual(upcoming[0].plannings.map((p) => p.id), [10]); // next days / calendar
  assert.equal(kpis.totalItems, 1); // checklist % only from the active idea
  assert.equal(kpis.checklistPct, 100);
  assert.equal(kpis.upcomingCount, 1);
});

test("cycle filters also ignore inactive ideas", () => {
  assert.deepEqual(dashboard("5").scoped.plannings, []); // cycle only has the inactive planning
  assert.deepEqual(dashboard(CYCLE_FILTER_NONE).scoped.plannings.map((p) => p.id), [10]);
});

// ---- Stage 2: funnel by stage and new blocks ----
import { buildCategoryStages, buildIntensityWeeks, buildNextDeliveries, buildSubtitle, findEmptyWeek } from "./dashboardMetrics.js";

test("funnel uses the maturity scale keys", () => {
  const free = { id: 7, name: "Livre", is_active: true, category };
  const funnel = buildFunnel([activeIdea, free], [planning(10, activeIdea, [])]);
  assert.deepEqual(funnel.stages.map((s) => s.key), ["draft", "shaping", "progress", "shipped"]);
  assert.equal(funnel.stages.find((s) => s.key === "draft").count, 1);
  assert.equal(funnel.stages.find((s) => s.key === "progress").count, 1);
});

test("category stages list one item per idea, in funnel order", () => {
  const free = { id: 7, name: "Livre", is_active: true, category };
  const rows = buildCategoryStages([activeIdea, free], [planning(10, activeIdea, [])], [category]);
  assert.deepEqual(rows[0].items.map((i) => i.stage), ["draft", "progress"]);
});

test("next deliveries mark late plannings and skip shipped ones", () => {
  const late = { ...planning(11, activeIdea, []), due_date: "2026-11-05" };
  const done = { ...planning(12, activeIdea, []), status: "Completed" };
  const list = buildNextDeliveries([planning(10, activeIdea, []), late, done], today);
  assert.deepEqual(list.map((d) => d.planning.id), [11, 10]);
  assert.equal(list[0].daysLate, 2);
  assert.equal(list[1].daysLate, 0);
});

test("intensity weeks and first empty future week", () => {
  const weeks = buildIntensityWeeks([planning(10, activeIdea, [])], today, 5);
  assert.equal(weeks.length, 5);
  assert.equal(weeks[0].total, 1);
  assert.equal(findEmptyWeek(weeks), weeks[1]);
});

test("subtitle is live", () => {
  assert.equal(buildSubtitle(1, [planning(10, activeIdea, [])], today), "Saturday, Nov 7 \u00b7 1 active idea \u00b7 1 due this week");
});

// UX review (UX-49): late plannings are counted in the subtitle, not hidden behind "0 due".
test("subtitle counts late plannings", () => {
  const late = { ...planning(11, activeIdea, []), due_date: "2026-11-05" };
  const done = { ...planning(12, activeIdea, []), due_date: "2026-11-01", status: "Completed" };
  assert.equal(
    buildSubtitle(1, [late, done], today),
    "Saturday, Nov 7 \u00b7 1 active idea \u00b7 1 late \u00b7 0 due this week"
  );
});
