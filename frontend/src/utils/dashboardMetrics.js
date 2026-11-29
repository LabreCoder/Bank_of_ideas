// Funções puras que transformam os dados da API nos números do Dashboard.
// Ficam fora dos componentes pra que cada bloco só receba o que vai exibir.
//
// REGRA (C06): o Dashboard só considera ideias ATIVAS. Ideias inativas e os
// plannings delas são removidos num único ponto, `filterByCycle`, antes de
// qualquer cálculo — assim funil, categorias, KPIs (inclusive % do checklist),
// próximos dias, calendário e tabela de projetos usam o mesmo conjunto.
import { addDays, dateKeyToLocalDate, localDateToKey, startOfDay } from "./calendar.js";
import { formatShortDate } from "./dateFormat.js";
import { stageFromPlanningStatus } from "./stage.js";

export const CYCLE_FILTER_ALL = "all";
export const CYCLE_FILTER_NONE = "none";

const TERMINAL_STATUSES = new Set(["Completed", "Cancelled"]);

export const UPCOMING_DAYS = 7;

// Estágios da escala de maturidade (Etapa 2), na ordem do funil.
// As chaves são as mesmas de utils/stage.js.
export const FUNNEL_STAGES = [
  { key: "draft", label: "Draft", hint: "Waiting for a plan" },
  { key: "shaping", label: "Shaping", hint: "Planned, not started" },
  { key: "progress", label: "In progress", hint: "Being produced" },
  { key: "shipped", label: "Shipped", hint: "Out in the world" },
];

export function pad2(value) {
  return String(value).padStart(2, "0");
}

export function isOpenPlanning(planning) {
  return !TERMINAL_STATUSES.has(planning.status);
}

// ---------------------------------------------------------------------------
// Filtro de cycle
// ---------------------------------------------------------------------------
// - "all":   tudo, com e sem cycle (inclui ideias Free).
// - "none":  plannings sem nenhum cycle + ideias Free.
// - <id>:    só os plannings daquele cycle e as ideias deles. Ideias Free não
//            pertencem a nenhum cycle, então ficam de fora.
//
// Antes do filtro de cycle, ideias inativas e seus plannings saem (ver REGRA no topo).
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
// Funil por estágio ("From spark to shipped")
// ---------------------------------------------------------------------------
// Ideias inativas e plannings cancelados não entram no funil.
export function buildFunnel(ideas, plannings) {
  const planningByIdeaId = new Map(plannings.map((p) => [p.idea.id, p]));
  const buckets = Object.fromEntries(FUNNEL_STAGES.map((stage) => [stage.key, []]));

  for (const idea of ideas) {
    if (!idea.is_active) continue;
    const planning = planningByIdeaId.get(idea.id);
    // Cancelado vira "archived" e fica fora do funil.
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

// Mantido por compatibilidade com quem importa daqui; a formatação em si
// fica em dateFormat.js (D05).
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
// Balanço por categoria ("A balanced bank?")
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
  if (uncategorized > 0) rows.push({ id: null, name: "No category", count: uncategorized });

  return rows
    .filter((row) => row.count > 0)
    .map((row) => ({ ...row, pct: total ? (row.count / total) * 100 : 0 }))
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// Tabela "Projects that need you"
// ---------------------------------------------------------------------------
// Plannings em aberto, do prazo mais próximo ao mais distante (sem prazo por último).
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
// Ideias por categoria e estágio ("Where your energy goes")
// ---------------------------------------------------------------------------
// Cada linha traz as ideias da categoria com o estágio de cada uma, na ordem
// do funil (Draft primeiro), pra desenhar um quadradinho por ideia.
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
// Próximas entregas ("Next deliveries")
// ---------------------------------------------------------------------------
// Plannings em Shaping ou In progress com prazo, do mais próximo ao mais
// distante (atrasados primeiro, com `daysLate`).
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
// Intensidade de entregas (próximas semanas) e semana vazia
// ---------------------------------------------------------------------------
// A grade começa no domingo, igual ao calendário do app.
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

// Primeira semana futura (a partir da próxima) sem nada planejado.
export function findEmptyWeek(weeks) {
  return weeks.slice(1).find((week) => week.total === 0) ?? null;
}

// ---------------------------------------------------------------------------
// Subtítulo vivo do cabeçalho: "Saturday, Nov 28 · 8 active ideas · 2 due this week"
// ---------------------------------------------------------------------------
export function buildSubtitle(activeCount, plannings, today = new Date()) {
  const todayStart = startOfDay(today);
  const startKey = localDateToKey(todayStart);
  const endKey = localDateToKey(addDays(todayStart, 6));
  const dueThisWeek = plannings.filter(
    (p) => isOpenPlanning(p) && p.due_date && p.due_date >= startKey && p.due_date <= endKey
  ).length;
  const day = todayStart.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const ideas = `${activeCount} active ${activeCount === 1 ? "idea" : "ideas"}`;
  return [day, ideas, `${dueThisWeek} due this week`].join(" \u00b7 ");
}
