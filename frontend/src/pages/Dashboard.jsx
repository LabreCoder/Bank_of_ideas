import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { planningApi } from "../services/planning";
import { ideasApi } from "../services/ideas";
import { categoriesApi } from "../services/categories";
import { cycleApi } from "../services/cycle";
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
import GettingStarted from "../components/onboarding/GettingStarted";
import { buildCategoryColorMap } from "../utils/categoryColors";
import {
  CYCLE_FILTER_ALL,
  buildCategoryStages,
  buildFunnel,
  buildIntensityWeeks,
  buildKpis,
  buildNextDeliveries,
  buildProjectRows,
  buildSubtitle,
  filterByCycle,
  findEmptyWeek,
  getUpcomingDays,
} from "../utils/dashboardMetrics";

const CALENDAR_VIEW_STORAGE_KEY = "content-planner-dashboard-calendar-view";
const CALENDAR_VIEWS = ["month", "week", "day"];

function getInitialCalendarView() {
  const stored = localStorage.getItem(CALENDAR_VIEW_STORAGE_KEY);
  if (CALENDAR_VIEWS.includes(stored)) return stored;
  return "month";
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [calendarView, setCalendarView] = useState(getInitialCalendarView);
  const [plannings, setPlannings] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [cycleFilter, setCycleFilter] = useState(CYCLE_FILTER_ALL);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    localStorage.setItem(CALENDAR_VIEW_STORAGE_KEY, calendarView);
  }, [calendarView]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [planningsData, ideasData, categoriesData, cyclesData] = await Promise.all([
          planningApi.list(),
          ideasApi.list(),
          categoriesApi.list(),
          cycleApi.list(),
        ]);
        setPlannings(planningsData);
        setIdeas(ideasData);
        setCategories(categoriesData);
        setCycles(cyclesData);
      } catch (err) {
        setError(err.message || "It was not possible to load the dashboard data.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Cores calculadas a partir da lista completa de categorias, pra não
  // mudarem quando o filtro de cycle reduz os dados exibidos.
  const colorMap = useMemo(() => buildCategoryColorMap(categories), [categories]);
  const ideaById = useMemo(() => new Map(ideas.map((idea) => [idea.id, idea])), [ideas]);

  const scoped = useMemo(
    () => filterByCycle(ideas, plannings, cycles, cycleFilter),
    [ideas, plannings, cycles, cycleFilter]
  );

  const funnel = useMemo(() => buildFunnel(scoped.ideas, scoped.plannings), [scoped]);
  const categoryRows = useMemo(
    () => buildCategoryStages(scoped.ideas, scoped.plannings, categories),
    [scoped, categories]
  );
  const deliveries = useMemo(() => buildNextDeliveries(scoped.plannings), [scoped.plannings]);
  const intensityWeeks = useMemo(() => buildIntensityWeeks(scoped.plannings), [scoped.plannings]);
  const emptyWeek = useMemo(() => findEmptyWeek(intensityWeeks), [intensityWeeks]);
  const subtitle = useMemo(
    () => buildSubtitle(funnel.total, scoped.plannings),
    [funnel.total, scoped.plannings]
  );
  const upcomingDays = useMemo(() => getUpcomingDays(scoped.plannings), [scoped.plannings]);
  const kpis = useMemo(
    () => buildKpis(funnel, scoped.plannings, categoryRows, upcomingDays),
    [funnel, scoped.plannings, categoryRows, upcomingDays]
  );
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

  const handleDayClick = (key, dayPlannings) => {
    if (calendarView === "day") return;
    setSelectedDay({ key, plannings: dayPlannings });
  };

  // D02: detalhe e criação têm URL própria; o "voltar" dessas telas usa o
  // histórico e retorna para cá.
  const handleOpenPlanning = (planningId) => navigate(`/planning/${planningId}`);
  const handleNewIdea = () => navigate("/ideas/new");

  return (
    <div className="rule-sections space-y-4">
      <DashboardHeader
        cycles={cycles}
        cycleFilter={cycleFilter}
        onCycleFilterChange={setCycleFilter}
        onNewIdea={handleNewIdea}
        subtitle={subtitle}
      />

      {/* Tour de boas-vindas (v1): some sozinha quando o tour termina ou a pessoa esconde a lista. */}
      <GettingStarted />

      {error && (
        <div className="bg-status-red-bg border border-status-red-border text-status-red-fg text-sm rounded-md p-3">
          {error}
        </div>
      )}

      {loading ? (
        <div className="panel h-96 flex items-center justify-center text-ui-text-muted">
          Loading dashboard...
        </div>
      ) : (
        <>
          {/* Ordem do protótipo: funil → energia + próximas entregas → intensidade + semana vazia.
              A faixa de KPIs saiu (o funil já mostra as contagens); tabela e calendário completo vão para o fim. */}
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

          <CollapsibleSection title="Full calendar" subtitle="month, week and day views">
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
              onDayClick={handleDayClick}
              onOpenPlanning={handleOpenPlanning}
            />
          </CollapsibleSection>
        </>
      )}

      {selectedDay && (
        <DayIdeasModal
          dateKey={selectedDay.key}
          plannings={selectedDay.plannings}
          view={calendarView}
          onOpenPlanning={handleOpenPlanning}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </div>
  );
}