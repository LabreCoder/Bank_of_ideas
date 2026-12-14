// Pure functions that turn the API data into the Dashboard numbers.
// They live outside the components so each block only receives what it will display.
//
// RULE (C06): the Dashboard only considers ACTIVE ideas. Inactive ideas and their
// plannings are removed in a single place, `filterByCycle`, before
// any calculation — so funnel, categories, KPIs (including checklist %),
// next days, calendar and projects table all use the same set.
import { addDays, dateKeyToLocalDate, localDateToKey, startOfDay } from "./calendar.js";
import { appLocale, formatShortDate } from "./dateFormat.js";
import { stageLabel } from "./labels.js";
import { stageFromPlanningStatus } from "./stage.js";
import { tx } from "../i18n/runtime.js";

export const CYCLE_FILTER_ALL = "all";
export const CYCLE_FILTER_NONE = "none";

const TERMINAL_STATUSES = new Set(["Completed", "Cancelled"]);

export const UPCOMING_DAYS = 7;

// Stages of the maturity scale (Stage 2), in funnel order.
// The keys are the same as in utils/stage.js. Label and hint are read in the interface
// language at each use (getters), so a language change never leaves them in the old one.
function funnelStage(key) {
  return {
    key,
    get label() {
      return stageLabel(key);
    },
    get hint() {
      return tx(`dashboard.funnel.hints.${key}`);
    },
  };
}

export const FUNNEL_STAGES = ["draft", "shaping", "progress", "shipped"].map(funnelStage);

export function pad2(value) {
  return String(value).padStart(2, "0");
}

export function isOpenPlanning(planning) {
  return !TERMINAL_STATUSES.has(planning.status);
}

// ---------------------------------------------------------------------------
// Cycle filter
// ---------------------------------------------------------------------------
// - "all":   everything, with and without cycle (includes Free ideas).
// - "none":  plannings without any cycle + Free ideas.
// - <id>:    only that cycle's plannings and their ideas. Free ideas don't
//            belong to any cycle, so they are left out.
//
// Before the cycle filter, inactive ideas and their plannings are removed (see RULE at the top).
export function filterByCycle(allIdeas, allPlannings, cycles, cycleFilter) {
  const ideas = allIdeas.filter((idea) => idea.is_active !== false);
  const plannings = allPlannings.filter((p) => p.idea?.is_active !== false);

  if (cycleFilter === CYCLE_FILTER_ALL) return { ideas, plannings };

  if (cycleFilter === CYCLE_FILTER_NONE) {
    const boundPlanningIds = new Set(cycles.flatMap((cycle) => cycle.plannings.map((p) => p.id)));
    const unboundPlannings = plannings.filter((p) => !boundPlanningIds.has(p.id));
    const boundIdeaIds = new Set(
      plannings.filter((p) => boundPlanningIds.has(p.id)).map((p) => p.idea.id)
    );
    return {
      ideas: ideas.filter((idea) => !boundIdeaIds.has(idea.id)),
      plannings: unboundPlannings,
    };
  }

  const cycle = cycles.find((c) => String(c.id) === String(cycleFilter));
  const planningIds = new Set((cycle?.plannings ?? []).map((p) => p.id));
  const scopedPlannings = plannings.filter((p) => planningIds.has(p.id));
  const ideaIds = new Set(scopedPlannings.map((p) => p.idea.id));
  return {
    ideas: ideas.filter((idea) => ideaIds.has(idea.id)),
    plannings: scopedPlannings,
  };
}

// ---------------------------------------------------------------------------
// Funnel by stage ("From spark to shipped")
// ---------------------------------------------------------------------------
// Inactive ideas and cancelled plannings are not part of the funnel.
export function buildFunnel(ideas, plannings) {
  const planningByIdeaId = new Map(plannings.map((p) => [p.idea.id, p]));
  const buckets = Object.fromEntries(FUNNEL_STAGES.map((stage) => [stage.key, []]));

  for (const idea of ideas) {
    if (!idea.is_active) continue;
    const planning = planningByIdeaId.get(idea.id);
    // Cancelled becomes "archived" and stays out of the funnel.
    const stageKey = planning ? stageFromPlanningStatus(planning.status) : "draft";
    if (buckets[stageKey]) buckets[stageKey].push(idea);
  }

  const total = FUNNEL_STAGES.reduce((sum, stage) => sum + buckets[stage.key].length, 0);
  const stages = FUNNEL_STAGES.map((stage) => {
    const stageIdeas = buckets[stage.key];
    return {
      ...stage,
      ideas: stageIdeas,
      count: stageIdeas.length,
      pct: total ? (stageIdeas.length / total) * 100 : 0,
    };
  });

  return { stages, total };
}

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------
export function getUpcomingDays(plannings, today = new Date()) {
  const start = startOfDay(today);
  return Array.from({ length: UPCOMING_DAYS }, (_, index) => {
    const date = addDays(start, index);
    const key = localDateToKey(date);
    return {
      date,
      key,
      isToday: index === 0,
      plannings: plannings.filter((p) => isOpenPlanning(p) && p.due_date === key),
    };
  });
}

// Kept for compatibility with whoever imports it from here; the formatting itself
// lives in dateFormat.js (D05).
export function formatDueLabel(dateKey) {
  return formatShortDate(dateKey);
}

export function isOverdue(planning, today = new Date()) {
  return Boolean(planning.due_date) && planning.due_date < localDateToKey(startOfDay(today));
}

// ---------------------------------------------------------------------------
// KPIs
// ---------------------------------------------------------------------------
export function buildKpis(funnel, plannings, categoryRows, upcomingDays) {
  const checklistItems = plannings.flatMap((p) => p.checklist_items ?? []);
  const doneItems = checklistItems.filter((item) => item.is_done).length;
  const totalItems = checklistItems.length;

  const executionCount = funnel.stages.find((s) => s.key === "progress")?.count ?? 0;
  const upcomingCount = upcomingDays.reduce((sum, day) => sum + day.plannings.length, 0);

  return {
    bankCount: funnel.total,
    categoriesCount: categoryRows.length,
    executionCount,
    executionPct: funnel.total ? Math.round((executionCount / funnel.total) * 100) : 0,
    checklistPct: totalItems ? Math.round((doneItems / totalItems) * 100) : 0,
    doneItems,
    totalItems,
    upcomingCount,
  };
}

// ---------------------------------------------------------------------------
// Balance by category ("A balanced bank?")
// ---------------------------------------------------------------------------
export function buildCategoryBalance(ideas, categories) {
  const activeIdeas = ideas.filter((idea) => idea.is_active);
  const total = activeIdeas.length;

  const rows = categories.map((category) => ({
    id: category.id,
    name: category.name,
    count: activeIdeas.filter((idea) => idea.category?.id === category.id).length,
  }));

  const uncategorized = activeIdeas.filter((idea) => !idea.category).length;
  if (uncategorized > 0) rows.push({ id: null, name: tx("dashboard.energy.noCategory"), count: uncategorized });

  return rows
    .filter((row) => row.count > 0)
    .map((row) => ({ ...row, pct: total ? (row.count / total) * 100 : 0 }))
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// "Projects that need you" table
// ---------------------------------------------------------------------------
// Open plannings, from the nearest due date to the farthest (no due date last).
export function buildProjectRows(plannings, ideaById) {
  return plannings
    .filter(isOpenPlanning)
    .sort((a, b) => {
      if (!a.due_date && !b.due_date) return 0;
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date.localeCompare(b.due_date);
    })
    .map((planning) => {
      const items = [...(planning.checklist_items ?? [])].sort((a, b) => a.position - b.position);
      const done = items.filter((item) => item.is_done).length;
      return {
        planning,
        categoryId: ideaById.get(planning.idea.id)?.category?.id ?? null,
        categoryName: ideaById.get(planning.idea.id)?.category?.name ?? null,
        nextStep: items.find((item) => !item.is_done)?.description ?? null,
        done,
        total: items.length,
        pct: items.length ? Math.round((done / items.length) * 100) : 0,
      };
    });
}

// ---------------------------------------------------------------------------
// Ideas by category and stage ("Where your energy goes")
// ---------------------------------------------------------------------------
// Each row has the category's ideas with each one's stage, in funnel
// order (Draft first), to draw one square per idea.
export function buildCategoryStages(ideas, plannings, categories) {
  const funnel = buildFunnel(ideas, plannings);
  const stageByIdea = new Map();
  for (const stage of funnel.stages) {
    for (const idea of stage.ideas) stageByIdea.set(idea.id, stage.key);
  }
  const order = FUNNEL_STAGES.map((s) => s.key);
  return buildCategoryBalance(ideas, categories).map((row) => {
    const items = ideas
      .filter((idea) => idea.is_active && (idea.category?.id ?? null) === row.id && stageByIdea.has(idea.id))
      .map((idea) => ({ id: idea.id, name: idea.name, stage: stageByIdea.get(idea.id) }))
      .sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
    return { ...row, items };
  });
}

// ---------------------------------------------------------------------------
// Next deliveries ("Next deliveries")
// ---------------------------------------------------------------------------
// Plannings in Shaping or In progress with a due date, from nearest to
// farthest (overdue first, with `daysLate`).
export function buildNextDeliveries(plannings, today = new Date()) {
  const todayStart = startOfDay(today);
  return plannings
    .filter((p) => p.due_date && ["shaping", "progress"].includes(stageFromPlanningStatus(p.status)))
    .map((planning) => {
      const diff = Math.round((dateKeyToLocalDate(planning.due_date) - todayStart) / 86400000);
      return { planning, stage: stageFromPlanningStatus(planning.status), daysLate: diff < 0 ? -diff : 0 };
    })
    .sort((a, b) => a.planning.due_date.localeCompare(b.planning.due_date));
}

// ---------------------------------------------------------------------------
// Delivery intensity (upcoming weeks) and empty week
// ---------------------------------------------------------------------------
// The grid starts on Sunday, same as the app calendar.
export function buildIntensityWeeks(plannings, today = new Date(), weeks = 5) {
  const todayStart = startOfDay(today);
  const todayKey = localDateToKey(todayStart);
  const countByKey = new Map();
  for (const p of plannings) {
    if (!p.due_date || !isOpenPlanning(p)) continue;
    countByKey.set(p.due_date, (countByKey.get(p.due_date) ?? 0) + 1);
  }
  const first = addDays(todayStart, -todayStart.getDay());
  return Array.from({ length: weeks }, (_, w) => {
    const start = addDays(first, w * 7);
    const days = Array.from({ length: 7 }, (_, k) => {
      const date = addDays(start, k);
      const key = localDateToKey(date);
      const count = countByKey.get(key) ?? 0;
      return { date, key, count, level: Math.min(count, 3), isToday: key === todayKey, isPast: key < todayKey };
    });
    return { start, days, total: days.reduce((sum, d) => sum + d.count, 0) };
  });
}

// First future week (starting from the next one) with nothing planned.
export function findEmptyWeek(weeks) {
  return weeks.slice(1).find((week) => week.total === 0) ?? null;
}

// ---------------------------------------------------------------------------
// Live header subtitle: "Saturday, Nov 28 · 8 active ideas · 2 due this week"
// ---------------------------------------------------------------------------
export function buildSubtitle(activeCount, plannings, today = new Date()) {
  const todayStart = startOfDay(today);
  const startKey = localDateToKey(todayStart);
  const endKey = localDateToKey(addDays(todayStart, 6));
  const dueThisWeek = plannings.filter(
    (p) => isOpenPlanning(p) && p.due_date && p.due_date >= startKey && p.due_date <= endKey
  ).length;
  // UX review (UX-49): open plannings already past their due date are said, not hidden
  // behind "0 due this week".
  const late = plannings.filter((p) => isOpenPlanning(p) && p.due_date && p.due_date < startKey).length;
  const locale = appLocale();
  const date = todayStart.toLocaleDateString(locale, { weekday: "long", month: "short", day: "numeric" });
  // The line starts with the date: capital first letter (Portuguese weekdays are lowercase).
  const day = date.charAt(0).toLocaleUpperCase(locale) + date.slice(1);
  const ideas = tx("dashboard.subtitle.activeIdeas", { count: activeCount });
  const parts = [day, ideas];
  if (late > 0) parts.push(tx("dashboard.subtitle.late", { count: late }));
  parts.push(tx("dashboard.subtitle.dueThisWeek", { due: dueThisWeek }));
  return parts.join(" \u00b7 ");
}
