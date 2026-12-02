import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { planningApi } from "../services/planning";
import { ideasApi } from "../services/ideas";
import { categoriesApi } from "../services/categories";
import { ownersApi } from "../services/owners";
import { cycleApi } from "../services/cycle";
import PlanningCard from "../components/Planning/PlanningCard";
import PlanningFormPanel from "../components/Planning/PlanningFormPanel";
import PlanningDetailPanel from "../components/Planning/PlanningDetailPanel";
import IdeaFilterBar from "../components/Filters/IdeaFilterBar";
import NotFoundMessage from "../components/Default/NotFoundMessage";
import ScopeToggle from "../components/auth/ScopeToggle";
import { Button, ButtonLink, Card } from "../components/ui";
import { useIdeaFilters } from "../hooks/useIdeaFilters";
import { useGoBack } from "../hooks/useGoBack";
import { matchesIdeaFilters } from "../utils/ideaFilters";

import { TERMINAL_PLANNING_STATUSES } from "../utils/planningStatus";
import { STAGES, stageFromPlanningStatus } from "../utils/stage";
import { formatMediumDate } from "../utils/dateFormat";

// Filtro por estágio da lista (derivado do status do planning).
const STAGE_FILTERS = [
  { value: "All", label: "All" },
  { value: "shaping", label: STAGES.shaping.label },
  { value: "progress", label: STAGES.progress.label },
  { value: "shipped", label: STAGES.shipped.label },
  { value: "archived", label: STAGES.archived.label },
];

// D02: lista (/planning), criação (/planning/new) e detalhe (/planning/:id)
// vêm da URL — voltar do navegador, F5 e links compartilhados funcionam.
export default function Planning() {
  const { planningId: planningParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  // ?cycle=<id>: mostra só os plannings vinculados àquele ciclo.
  const cycleParam = searchParams.get("cycle");
  const cycleFilterId = cycleParam && Number.isInteger(Number(cycleParam)) ? Number(cycleParam) : null;
  const navigate = useNavigate();
  const { goBack, hasInternalHistory } = useGoBack("/planning");

  const isCreate = planningParam === "new";
  const detailId = planningParam && !isCreate ? Number(planningParam) : null;
  const invalidParam = Boolean(planningParam) && !isCreate && !Number.isInteger(detailId);

  const [plannings, setPlannings] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [categories, setCategories] = useState([]);
  const [owners, setOwners] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Planning buscado por id (GET /planning/{id}) quando a URL é aberta direto
  // e a lista ainda não o contém.
  const [fetchedPlanning, setFetchedPlanning] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState("All");
  const { filters, updateFilter, resetFilters, activeCount } = useIdeaFilters();

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [planningsData, ideasData, categoriesData, ownersData, cyclesData] = await Promise.all([
        planningApi.list(),
        ideasApi.list(),
        categoriesApi.list(),
        ownersApi.list(),
        // Ciclos só enriquecem a tela (links e filtro): falhar aqui não derruba a lista.
        cycleApi.list().catch(() => []),
      ]);
      setCycles(cyclesData);
      setPlannings(planningsData);
      setIdeas(ideasData);
      setCategories(categoriesData);
      setOwners(ownersData);
    } catch (err) {
      setError(err.message || "It was not possible to load the data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const listedPlanning = detailId ? plannings.find((p) => p.id === detailId) : null;
  const detailPlanning =
    listedPlanning ?? (fetchedPlanning?.id === detailId ? fetchedPlanning : null);

  useEffect(() => {
    setNotFound(false);
    if (!detailId || listedPlanning) return undefined;
    let cancelled = false;
    planningApi
      .get(detailId)
      .then((planning) => !cancelled && setFetchedPlanning(planning))
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message || "It was not possible to load the planning.");
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, Boolean(listedPlanning)]); // eslint-disable-line react-hooks/exhaustive-deps

  const cycleFilter = cycleFilterId ? cycles.find((c) => c.id === cycleFilterId) : null;
  const clearCycleFilter = () =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("cycle");
        return next;
      },
      { replace: true }
    );

  // Base da lista: plannings do ciclo (se houver ?cycle=) + filtros de ideia.
  const basePlannings = useMemo(() => {
    const inCycle = cycleFilterId
      ? new Set((cycleFilter?.plannings || []).map((p) => p.id))
      : null;
    return plannings.filter(
      (p) => (!inCycle || inCycle.has(p.id)) && matchesIdeaFilters(p.idea || {}, filters)
    );
  }, [plannings, filters, cycleFilterId, cycleFilter]);

  const stageCounts = useMemo(() => {
    const counts = { All: basePlannings.length };
    for (const { value } of STAGE_FILTERS) {
      if (value !== "All") {
        counts[value] = basePlannings.filter((p) => stageFromPlanningStatus(p.status) === value).length;
      }
    }
    return counts;
  }, [basePlannings]);

  const filteredPlannings = useMemo(
    () =>
      activeTab === "All"
        ? basePlannings
        : basePlannings.filter((p) => stageFromPlanningStatus(p.status) === activeTab),
    [basePlannings, activeTab]
  );

  // Estado vazio que ensina só quando não há plannings nem filtros (aba, ideia ou ?cycle=).
  const hasFilters = activeCount > 0 || activeTab !== "All" || Boolean(cycleFilterId);

  // Subtítulo vivo: total e o próximo prazo entre os plannings em aberto.
  const subtitle = useMemo(() => {
    const total = `${plannings.length} planning${plannings.length === 1 ? "" : "s"}`;
    const upcoming = plannings
      .filter((p) => p.due_date && !TERMINAL_PLANNING_STATUSES.has(p.status))
      .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
    return upcoming
      ? `${total} · next due: ${upcoming.idea.name}, ${formatMediumDate(upcoming.due_date)}`
      : total;
  }, [plannings]);

  const availableIdeas = useMemo(
    () => ideas.filter((idea) => idea.execution_status === "Free" && idea.is_active),
    [ideas]
  );

  const handleCreate = async (payload) => {
    const created = await planningApi.create(payload);
    setPlannings((prev) => [created, ...prev]);
    setIdeas((prev) =>
      prev.map((idea) =>
        idea.id === created.idea?.id ? { ...idea, execution_status: "In Planning" } : idea
      )
    );
    goBack();
  };

  const handleUpdated = (updated) => {
    setPlannings((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setFetchedPlanning((current) => (current?.id === updated.id ? updated : current));
  };

  const handleDeleted = (planningId) => {
    const removed = plannings.find((p) => p.id === planningId) ?? detailPlanning;
    setPlannings((prev) => prev.filter((p) => p.id !== planningId));
    setFetchedPlanning(null);
    if (removed && removed.idea) {
      setIdeas((prev) =>
        prev.map((idea) =>
          idea.id === removed.idea.id ? { ...idea, execution_status: "Free" } : idea
        )
      );
    }
    goBack();
  };

  if (invalidParam || (detailId && notFound)) {
    return <NotFoundMessage title="Planning not found" listPath="/planning" listLabel="Planning" />;
  }

  if (detailId) {
    if (!detailPlanning) {
      return (
        <div className="py-20 text-center text-ui-text-muted">
          {error || "Loading planning..."}
        </div>
      );
    }
    return (
      <PlanningDetailPanel
        planning={detailPlanning}
        cycles={cycles}
        backLabel={hasInternalHistory ? "Back" : "Planning"}
        onClose={goBack}
        onUpdated={handleUpdated}
        onDeleted={handleDeleted}
      />
    );
  }

  if (isCreate) {
    return (
      <PlanningFormPanel
        availableIdeas={availableIdeas}
        initialIdeaId={searchParams.get("ideaId") || ""}
        backLabel={hasInternalHistory ? "Back" : "Planning"}
        onClose={goBack}
        onSubmit={handleCreate}
      />
    );
  }

  return (
    <div className="animate-fade-in pb-10">
      {/* Cabeçalho */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <header className="min-w-0">
          <h1 className="text-xl font-semibold text-ui-text-primary">Planning</h1>
          <p className="num mt-1 text-sm text-ui-text-muted [overflow-wrap:anywhere]" aria-live="polite">
            {loading ? "Loading plannings..." : subtitle}
          </p>
        </header>
        {/* Em telas estreitas o seletor (só admin) e o botão descem para a linha de baixo. */}
        <div className="flex flex-wrap items-center gap-3">
          <ScopeToggle />
          <Button onClick={() => navigate("/planning/new")} className="shrink-0">
            + New Planning
          </Button>
        </div>
      </div>

      {cycleFilterId && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-ui-border bg-ui-surface-2 py-1 pl-3 pr-1 text-sm text-ui-text-secondary">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              Cycle: {cycleFilter ? cycleFilter.name : `#${cycleFilterId}`}
            </span>
            <button
              type="button"
              onClick={clearCycleFilter}
              aria-label="Remove cycle filter"
              className="rounded-full px-2 text-ui-text-muted hover:text-ui-text-primary"
            >
              ✕
            </button>
          </span>
          {/* Sem o ciclo (excluído ou falha ao carregar), explica a lista vazia. */}
          {!loading && !cycleFilter && (
            <span className="text-sm text-ui-text-muted">
              This cycle could not be loaded, so no plannings are shown. Remove the filter to see all plannings.
            </span>
          )}
        </div>
      )}

      <div role="group" aria-label="Filter by stage" className="mb-3 flex flex-wrap gap-2">
        {STAGE_FILTERS.map((f) => {
          const active = activeTab === f.value;
          return (
            <button
              key={f.value}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveTab(f.value)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors ${
                active
                  ? "border-accent-600 bg-ui-surface-2 font-medium text-ui-accent-strong"
                  : "border-ui-border text-ui-text-secondary hover:text-ui-text-primary"
              }`}
            >
              {f.label}
              <span className="num text-xs text-ui-text-muted">{stageCounts[f.value]}</span>
            </button>
          );
        })}
      </div>

      <IdeaFilterBar
        categories={categories}
        owners={owners}
        filters={filters}
        onChange={updateFilter}
        onClear={resetFilters}
        activeCount={activeCount}
      />

      {error && (
        <div className="bg-status-red-bg border border-status-red-border text-status-red-fg text-sm rounded-md p-3 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <Card className="h-96 flex items-center justify-center text-ui-text-muted">
          Loading plannings...
        </Card>
      ) : filteredPlannings.length === 0 && plannings.length === 0 && !hasFilters ? (
        // M4 — estado vazio que ensina (docs/onboarding/ESPECIFICACAO_TOUR.md §2.4).
        <Card className="h-96 flex flex-col items-center justify-center text-center text-ui-text-muted">
          <p className="font-medium text-ui-text-secondary">No plannings yet</p>
          <p className="mt-1 max-w-md text-sm">A planning turns an idea into dated steps.</p>
          <ButtonLink to="/planning/new" className="mt-4">
            + New Planning
          </ButtonLink>
        </Card>
      ) : filteredPlannings.length === 0 ? (
        <Card className="h-96 flex items-center justify-center text-ui-text-muted">
          No planning found with the current filters.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredPlannings.map((planning) => (
            <PlanningCard key={planning.id} planning={planning} />
          ))}
        </div>
      )}
    </div>
  );
}