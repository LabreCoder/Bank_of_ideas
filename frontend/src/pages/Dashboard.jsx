import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useList, useListsStatus } from "../services/queries";
import ErrorBanner from "../components/Default/ErrorBanner";
import CalendarGrid from "../components/Calendar/CalendarGrid";
import CalendarLegend from "../components/Calendar/CalendarLegend";
import DayIdeasModal from "../components/Dashboard/DayIdeasModal";
import DashboardHeader from "../components/Dashboard/DashboardHeader";
import StageFunnelCard from "../components/Dashboard/StageFunnelCard";
import CategoryBalanceCard from "../components/Dashboard/CategoryBalanceCard";
import ProjectsTable from "../components/Dashboard/ProjectsTable";
import NextDaysCard from "../components/Dashboard/NextDaysCard";
import IntensityCard from "../components/Dashboard/IntensityCard";
import EmptyWeekCard from "../components/Dashboard/EmptyWeekCard";
import CollapsibleSection from "../components/Dashboard/CollapsibleSection";
import { usePageTitle } from "../hooks/usePageTitle";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { planningApi } from "../services/planning";
import { formatShortDate } from "../utils/dateFormat";
import { buildCategoryColorMap } from "../utils/categoryColors";
import {
  CYCLE_FILTER_ALL,
  CYCLE_FILTER_NONE,
  buildCategoryStages,
  buildFunnel,
  buildIntensityWeeks,
  buildNextDeliveries,
  buildProjectRows,
  buildSubtitle,
  filterByCycle,
  findEmptyWeek,
  getUpcomingDays,
} from "../utils/dashboardMetrics";

const CALENDAR_VIEW_STORAGE_KEY = "content-planner-dashboard-calendar-view";
// UX review (UX-22): the cycle filter is kept like the calendar view and the scope, so switching
// "Everyone / Only mine" (which reloads the page) no longer drops it.
const CYCLE_FILTER_STORAGE_KEY = "content-planner-dashboard-cycle";
const CALENDAR_VIEWS = ["month", "week", "day"];

function getInitialCalendarView() {
  const stored = localStorage.getItem(CALENDAR_VIEW_STORAGE_KEY);
  if (CALENDAR_VIEWS.includes(stored)) return stored;
  return "month";
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  usePageTitle(t("dashboard.header.title"));
  // Texts built in src/utils (dashboardMetrics) follow the language: recomputed when it changes.
  const language = i18n.language;
  const navigate = useNavigate();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [calendarView, setCalendarView] = useState(getInitialCalendarView);
  // Cached lists (services/queries.js): when coming back to the Dashboard, the
  // stored data shows up immediately and is refreshed in the background.
  const [plannings, , planningsQuery] = useList("planning");
  const [ideas, , ideasQuery] = useList("ideas");
  const [categories, , categoriesQuery] = useList("category");
  const [cycles, , cyclesQuery] = useList("cycle");
  const { isAdmin, scope } = useAuth();
  const [storedCycleFilter, setCycleFilterState] = useState(
    () => localStorage.getItem(CYCLE_FILTER_STORAGE_KEY) || CYCLE_FILTER_ALL
  );
  // A remembered cycle that no longer exists (deleted, or out of this scope) falls back to "All cycles".
  const cycleFilter =
    storedCycleFilter === CYCLE_FILTER_ALL ||
    storedCycleFilter === CYCLE_FILTER_NONE ||
    cycles.some((c) => String(c.id) === String(storedCycleFilter))
      ? storedCycleFilter
      : CYCLE_FILTER_ALL;
  const setCycleFilter = (value) => {
    setCycleFilterState(value);
    try {
      localStorage.setItem(CYCLE_FILTER_STORAGE_KEY, value);
    } catch {
      // Storage unavailable: the filter just isn't remembered.
    }
  };
  const { loading, loadError: error, refetch } = useListsStatus(
    [planningsQuery, ideasQuery, categoriesQuery, cyclesQuery],
    t("dashboard.page.loadError")
  );
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    localStorage.setItem(CALENDAR_VIEW_STORAGE_KEY, calendarView);
  }, [calendarView]);

  // Colors computed from the full category list, so they don't
  // change when the cycle filter narrows the displayed data.
  const colorMap = useMemo(() => buildCategoryColorMap(categories), [categories]);
  const ideaById = useMemo(() => new Map(ideas.map((idea) => [idea.id, idea])), [ideas]);

  const scoped = useMemo(
    () => filterByCycle(ideas, plannings, cycles, cycleFilter),
    [ideas, plannings, cycles, cycleFilter]
  );

  const funnel = useMemo(() => buildFunnel(scoped.ideas, scoped.plannings), [scoped, language]); // eslint-disable-line react-hooks/exhaustive-deps
  const categoryRows = useMemo(
    () => buildCategoryStages(scoped.ideas, scoped.plannings, categories),
    [scoped, categories, language] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const deliveries = useMemo(() => buildNextDeliveries(scoped.plannings), [scoped.plannings]);
  const intensityWeeks = useMemo(() => buildIntensityWeeks(scoped.plannings), [scoped.plannings]);
  const emptyWeek = useMemo(() => findEmptyWeek(intensityWeeks), [intensityWeeks]);
  // UX review (UX-22): an admin who left "Only mine" on sees it in the subtitle too.
  const subtitle = useMemo(
    () =>
      [buildSubtitle(funnel.total, scoped.plannings), isAdmin && scope === "mine" ? t("layout.scope.mine") : null]
        .filter(Boolean)
        .join(" \u00b7 "),
    [funnel.total, scoped.plannings, language, isAdmin, scope] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const upcomingDays = useMemo(() => getUpcomingDays(scoped.plannings), [scoped.plannings]);
  const projectRows = useMemo(
    () => buildProjectRows(scoped.plannings, ideaById),
    [scoped.plannings, ideaById]
  );

  const dueMap = useMemo(() => {
    const map = new Map();
    for (const planning of scoped.plannings) {
      if (!planning.due_date) continue;
      const key = planning.due_date;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(planning);
    }
    return map;
  }, [scoped.plannings]);

  // UX review (UX-05): the cards ("Next deliveries", "Delivery intensity") count planning
  // due dates, so they always open the day in "month" mode, whatever view the full
  // calendar was left in. Only the full calendar opens the day in its own view (and in
  // Day view the day is already on screen, so its click does nothing).
  const handleDayClick = (key, dayPlannings, view = "month") => {
    if (view === "day") return;
    setSelectedDay({ key, plannings: dayPlannings, view });
  };
  const handleCalendarDayClick = (key, dayPlannings) => handleDayClick(key, dayPlannings, calendarView);

  // UX review Phase 3: a planning dragged to another day (or to the "No date" tray: dateKey null)
  // gets that due date. The lists refresh by themselves after any write (queryClient.js). A refusal
  // (end before start, a cycle conflict) comes back as an error toast and nothing moves.
  const { notify } = useToast();
  const handleMovePlanning = async (planningId, dateKey) => {
    const planning = plannings.find((p) => p.id === planningId);
    if (!planning || (planning.due_date || null) === dateKey) return;
    const previous = planning.due_date || null;
    const fail = (err) => notify({ tone: "error", message: err.message || t("planning.detail.updateError") });
    try {
      await planningApi.update(planningId, { due_date: dateKey });
    } catch (err) {
      fail(err);
      return;
    }
    notify({
      message: dateKey ? t("dashboard.calendar.moved", { date: formatShortDate(dateKey) }) : t("dashboard.calendar.movedNoDate"),
      // "Undo" puts the previous date back directly (the list in this closure is already old).
      action: { label: t("common.toast.undo"), onClick: () => planningApi.update(planningId, { due_date: previous }).catch(fail) },
    });
  };

  // D02: detail and creation have their own URL; the "back" of those screens uses
  // the history and returns here.
  const handleOpenPlanning = (planningId) => navigate(`/planning/${planningId}`);

  return (
    <div className="animate-fade-in rule-sections space-y-4">
      <DashboardHeader
        cycles={cycles}
        cycleFilter={cycleFilter}
        onCycleFilterChange={setCycleFilter}
        // UX review (UX-45): no "0 active ideas" while loading or after a failed load.
        subtitle={loading || error ? null : subtitle}
      />

      {/* UX review (UX-16): role="alert" and "Try again"; the cards are hidden while it shows,
          so a failed load no longer looks like an empty account. */}
      <ErrorBanner message={error} onRetry={refetch} />

      {loading ? (
        <div className="panel h-96 flex items-center justify-center text-ui-text-muted">
          {t("dashboard.page.loading")}
        </div>
      ) : error ? null : (
        <>
          {/* Prototype order: funnel → energy + next deliveries → intensity + empty week.
              The KPI strip was removed (the funnel already shows the counts); table and full calendar go to the end. */}
          <StageFunnelCard funnel={funnel} />

          <div className="rule-cols grid grid-cols-1 gap-x-8 lg:grid-cols-2">
            <CategoryBalanceCard rows={categoryRows} colorMap={colorMap} />
            <NextDaysCard
              days={upcomingDays}
              deliveries={deliveries}
              ideaById={ideaById}
              colorMap={colorMap}
              onDayClick={handleDayClick}
              onOpenPlanning={handleOpenPlanning}
            />
          </div>

          <div className="rule-cols grid grid-cols-1 gap-x-8 lg:grid-cols-2">
            <IntensityCard weeks={intensityWeeks} dueMap={dueMap} onDayClick={handleDayClick} />
            {emptyWeek && <EmptyWeekCard week={emptyWeek} />}
          </div>

          <ProjectsTable rows={projectRows} colorMap={colorMap} onOpenPlanning={handleOpenPlanning} />

          <CollapsibleSection title={t("dashboard.page.fullCalendar")} subtitle={t("dashboard.page.fullCalendarHint")}>
            <div className="mb-3">
              <CalendarLegend view={calendarView} />
            </div>
            <CalendarGrid
              anchorDate={anchorDate}
              view={calendarView}
              onViewChange={setCalendarView}
              plannings={scoped.plannings}
              dueMap={dueMap}
              onAnchorDateChange={setAnchorDate}
              onDayClick={handleCalendarDayClick}
              onMovePlanning={handleMovePlanning}
              onOpenPlanning={handleOpenPlanning}
            />
          </CollapsibleSection>
        </>
      )}

      {selectedDay && (
        <DayIdeasModal
          dateKey={selectedDay.key}
          plannings={selectedDay.plannings}
          view={selectedDay.view}
          onOpenPlanning={handleOpenPlanning}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </div>
  );
}