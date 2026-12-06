import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { planningApi } from "../services/planning";
import { useList, useListsStatus } from "../services/queries";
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

// List filter by stage (derived from the planning status).
const STAGE_FILTERS = [
  { value: "All", label: "All" },
  { value: "shaping", label: STAGES.shaping.label },
  { value: "progress", label: STAGES.progress.label },
  { value: "shipped", label: STAGES.shipped.label },
  { value: "archived", label: STAGES.archived.label },
];

// D02: list (/planning), creation (/planning/new) and detail (/planning/:id)
// come from the URL — browser back, F5 and shared links work.
export default function Planning() {
  const { planningId: planningParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  // ?cycle=<id>: shows only the plannings linked to that cycle.
  const cycleParam = searchParams.get("cycle");
  const cycleFilterId = cycleParam && Number.isInteger(Number(cycleParam)) ? Number(cycleParam) : null;
  const navigate = useNavigate();
  const { goBack, hasInternalHistory } = useGoBack("/planning");

  const isCreate = planningParam === "new";
  const detailId = planningParam && !isCreate ? Number(planningParam) : null;
  const invalidParam = Boolean(planningParam) && !isCreate && !Number.isInteger(detailId);

  // Cached lists (services/queries.js): when coming back to Planning, they show up
  // immediately and are refreshed in the background. setPlannings/setIdeas update the cache.
  const [plannings, setPlannings, planningsQuery] = useList("planning");
  const [ideas, setIdeas, ideasQuery] = useList("ideas");
  const [categories, , categoriesQuery] = useList("category");
  const [owners, , ownersQuery] = useList("owner");
  // Cycles only enrich the screen (links and filter): if they fail, the list still works
  // (that's why they are not part of the error below).
  const [cycles, , cyclesQuery] = useList("cycle");
  const { loading: listsLoading, loadError } = useListsStatus(
    [planningsQuery, ideasQuery, categoriesQuery, ownersQuery],
    "It was not possible to load the data."
  );
  // With ?cycle=, the list depends on the cycles: wait for them to arrive before
  // saying "This cycle could not be loaded" or showing the empty list.
  const loading = listsLoading || (Boolean(cycleFilterId) && cyclesQuery.isPending && cyclesQuery.fetchStatus !== "idle");
  // Error from the planning opened via the URL.
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;
  // Planning fetched by id (GET /planning/{id}) when the URL is opened directly
  // and the list doesn't contain it yet.
  const [fetchedPlanning, setFetchedPlanning] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState("All");
  const { filters, updateFilter, resetFilters, activeCount } = useIdeaFilters();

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

  // List base: the cycle's plannings (if there is ?cycle=) + idea filters.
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

  // Empty state that teaches only when there are no plannings and no filters (tab, idea or ?cycle=).
  const hasFilters = activeCount > 0 || activeTab !== "All" || Boolean(cycleFilterId);

  // Live subtitle: total and the next due date among the open plannings.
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
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <header className="min-w-0">
          <h1 className="text-xl font-semibold text-ui-text-primary">Planning</h1>
          <p className="num mt-1 text-sm text-ui-text-muted [overflow-wrap:anywhere]" aria-live="polite">
            {loading ? "Loading plannings..." : subtitle}
          </p>
        </header>
        {/* On narrow screens the selector (admin only) and the button drop to the next line. */}
        <div className="flex flex-wrap items-center gap-3">
          <ScopeToggle />
          <Button onClick={() => navigate("/planning/new")} className="shrink-0" data-tour="new-planning">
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
          {/* Without the cycle (deleted or failed to load), explains the empty list. */}
          {!loading && !cycleFilter && (
            <span className="text-sm text-ui-text-muted">
              This cycle could not be loaded, so no plannings are shown. Remove the filter to see all plannings.
            </span>
          )}
        </div>
      )}

      <div role="group" aria-label="Filter by stage" className="mb-3 flex flex-wrap gap-2" data-tour="planning-stages">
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

      {/* data-tour: tour target (docs/tours-and-help/04-plan-and-execution.md §9). */}
      <div data-tour="planning-list">
      {loading ? (
        <Card className="h-96 flex items-center justify-center text-ui-text-muted">
          Loading plannings...
        </Card>
      ) : filteredPlannings.length === 0 && plannings.length === 0 && !hasFilters ? (
        // M4 — empty state that teaches (docs/tours-and-help/02-specification.md §2.4).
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
          {filteredPlannings.map((planning, index) => (
            <PlanningCard key={planning.id} planning={planning} data-tour={index === 0 ? "planning-card" : undefined} />
          ))}
        </div>
      )}
      </div>
    </div>
  );
}