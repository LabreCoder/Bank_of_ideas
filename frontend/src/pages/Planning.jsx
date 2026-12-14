import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { planningApi } from "../services/planning";
import { useList, useListsStatus } from "../services/queries";
import ErrorBanner from "../components/Default/ErrorBanner";
import PlanningCard from "../components/Planning/PlanningCard";
import PlanningFormPanel from "../components/Planning/PlanningFormPanel";
import PlanningDetailPanel from "../components/Planning/PlanningDetailPanel";
import SidePanel from "../components/Default/SidePanel";
import IdeaFilterBar from "../components/Filters/IdeaFilterBar";
import NotFoundMessage from "../components/Default/NotFoundMessage";
import ScopeToggle from "../components/auth/ScopeToggle";
import { Button, ButtonLink, Card, StageGlyph } from "../components/ui";
import { useIdeaFilters } from "../hooks/useIdeaFilters";
import { useGoBack } from "../hooks/useGoBack";
import { usePageTitle } from "../hooks/usePageTitle";
import HelpTip from "../components/onboarding/HelpTip";
import { useToast } from "../context/ToastContext";
import { trashApi } from "../services/trash";
import { matchesIdeaFilters } from "../utils/ideaFilters";

import { TERMINAL_PLANNING_STATUSES } from "../utils/planningStatus";
import { localDateToKey } from "../utils/calendar";
import { stageFromPlanningStatus } from "../utils/stage";
import { stageLabel } from "../utils/labels";
import { formatMediumDate } from "../utils/dateFormat";

// List filter by stage (derived from the planning status). The words come from
// stageLabel (src/utils/labels.js); "All" from the planning texts.
const STAGE_FILTERS = [
  { value: "All" },
  { value: "shaping" },
  { value: "progress" },
  { value: "shipped" },
  { value: "archived" },
];

// D02: list (/planning), creation (/planning/new) and detail (/planning/:id)
// come from the URL — browser back, F5 and shared links work.
export default function Planning() {
  const { t } = useTranslation();
  const { planningId: planningParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  // ?cycle=<id>: shows only the plannings linked to that cycle.
  const cycleParam = searchParams.get("cycle");
  const cycleFilterId = cycleParam && Number.isInteger(Number(cycleParam)) ? Number(cycleParam) : null;
  const navigate = useNavigate();
  const { goBack } = useGoBack("/planning");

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
  const { loading: listsLoading, loadError, refetch } = useListsStatus(
    [planningsQuery, ideasQuery, categoriesQuery, ownersQuery],
    t("planning.page.loadError")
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
  usePageTitle(isCreate ? t("planning.form.title") : detailPlanning?.idea?.name || t("planning.page.title"));
  const { notify } = useToast();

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
        else setError(err.message || t("planning.page.loadPlanningError"));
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
  // UX review (UX-07): "Clear filters" (bar and empty state) also resets the stage tab, and a
  // tab other than "All" counts as a filter. The cycle filter keeps its own ✕.
  const clearAllFilters = () => {
    resetFilters();
    setActiveTab("All");
  };

  // Live subtitle: total and the next due date among the open plannings.
  const subtitle = useMemo(() => {
    const total = t("planning.page.total", { count: plannings.length });
    // UX review (UX-49): a planning past its due date is "late", not the "next due".
    const todayKey = localDateToKey(new Date());
    const open = plannings.filter((p) => p.due_date && !TERMINAL_PLANNING_STATUSES.has(p.status));
    const late = open.filter((p) => p.due_date < todayKey).length;
    const upcoming = open
      .filter((p) => p.due_date >= todayKey)
      .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
    const parts = [total];
    if (late > 0) parts.push(t("planning.page.late", { count: late }));
    if (upcoming) {
      parts.push(t("planning.page.nextDue", { idea: upcoming.idea.name, date: formatMediumDate(upcoming.due_date) }));
    }
    return parts.join(" · ");
  }, [plannings, t]);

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
    // UX review (UX-03): the new planning opens, so its checklist and dates are right there;
    // this also covers a planning started from the idea drawer, which used to land back on the
    // idea. "replace" keeps the form out of the history.
    notify({ message: t("planning.toast.created") });
    navigate(`/planning/${created.id}`, { replace: true });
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
    // UX review Phase 3: the planning went to the trash, so "Undo" restores it from there.
    notify({
      message: t("planning.toast.deleted"),
      action: {
        label: t("common.toast.undo"),
        onClick: () =>
          trashApi
            .restoreLatest("planning", planningId)
            .then(() => notify({ message: t("planning.toast.restored") }))
            .catch((err) => notify({ tone: "error", message: err.message || t("settings.trash.restoreError") })),
      },
    });
    goBack();
  };

  if (invalidParam || (detailId && notFound)) {
    return (
      <NotFoundMessage title={t("planning.page.notFound")} listPath="/planning" listLabel={t("planning.page.title")} />
    );
  }

  // UX review (UX-54): the back link always names where it goes (it still uses the history).
  const backLabel = t("planning.page.title");

  // UX review D-4 (approved by the user on 2026-12-14): the planning opens in a side panel over the
  // list, which stays in place behind it (it used to replace the page). Its URL is still
  // /planning/:id; closing goes back through the history.
  const detailPanel = detailId ? (
    <SidePanel onClose={goBack} labelledBy="planning-panel-title">
      {detailPlanning ? (
        <PlanningDetailPanel
          key={detailPlanning.id}
          variant="panel"
          titleId="planning-panel-title"
          planning={detailPlanning}
          cycles={cycles}
          backLabel={backLabel}
          onClose={goBack}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      ) : (
        <p id="planning-panel-title" role="status" className="py-20 text-center text-ui-text-muted">
          {error || t("planning.page.loadingOne")}
        </p>
      )}
    </SidePanel>
  ) : null;

  if (isCreate) {
    return (
      <PlanningFormPanel
        availableIdeas={availableIdeas}
        initialIdeaId={searchParams.get("ideaId") || ""}
        backLabel={backLabel}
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
          {/* UX review (UX-43): what the stage on each card means (the funnel's help text). */}
          <h1 className="flex items-center gap-2 text-xl font-semibold text-ui-text-primary">
            {t("planning.page.title")}
            <HelpTip label={t("dashboard.funnel.helpLabel")}>{t("dashboard.funnel.help")}</HelpTip>
          </h1>
          <p className="num mt-1 text-sm text-ui-text-muted [overflow-wrap:anywhere]" aria-live="polite">
            {loading ? t("planning.page.loadingList") : loadError ? null : subtitle}
            {/* UX review (UX-41, UX-44): with filters on, the subtitle also says how many are shown. */}
            {!loading && !loadError && hasFilters && (
              <> · {t("common.showingOf", { shown: filteredPlannings.length, total: plannings.length })}</>
            )}
          </p>
        </header>
        {/* On narrow screens the selector (admin only) and the button drop to the next line. */}
        <div className="flex flex-wrap items-center gap-3">
          <ScopeToggle />
          <Button onClick={() => navigate("/planning/new")} className="shrink-0" data-tour="new-planning">
            {t("planning.page.newButton")}
          </Button>
        </div>
      </div>

      {/* Without the cycle (deleted or failed to load), explains the empty list. */}
      {cycleFilterId && !loading && !cycleFilter && (
        <p className="mb-3 text-sm text-ui-text-muted">{t("planning.page.cycleNotLoaded")}</p>
      )}

      {/* UX review (UX-23): the same filter bar as Ideas: stage tabs with their glyphs, and the
          cycle filter as one more chip with the same ✕. UX-45: hidden after a failed load.
          data-tour stays on the wrapper (tour step "Filter by stage"). */}
      <div hidden={Boolean(loadError)} data-tour="planning-stages">
      <IdeaFilterBar
        tabs={{
          items: STAGE_FILTERS.map((f) => ({
            value: f.value,
            label: f.value === "All" ? t("planning.page.stageAll") : stageLabel(f.value),
            count: stageCounts[f.value],
            icon: f.value === "All" ? undefined : <StageGlyph stage={f.value} />,
          })),
          active: activeTab,
          onChange: setActiveTab,
        }}
        categories={categories}
        owners={owners}
        filters={filters}
        onChange={updateFilter}
        onClear={clearAllFilters}
        activeCount={activeCount + (activeTab !== "All" ? 1 : 0)}
        extraChips={
          cycleFilterId
            ? [
                {
                  key: "cycle",
                  label: t("planning.page.cycleFilter", { name: cycleFilter ? cycleFilter.name : `#${cycleFilterId}` }),
                  onRemove: clearCycleFilter,
                },
              ]
            : []
        }
      />
      </div>

      <ErrorBanner message={error} onRetry={loadError ? refetch : undefined} />

      {/* data-tour: tour target (docs/tours-and-help/04-plan-and-execution.md §9). */}
      <div data-tour="planning-list">
      {loading ? (
        <Card className="h-96 flex items-center justify-center text-ui-text-muted">
          {t("planning.page.loadingList")}
        </Card>
      ) : loadError ? null : filteredPlannings.length === 0 && plannings.length === 0 && !hasFilters ? (
        // M4 — empty state that teaches (docs/tours-and-help/02-specification.md §2.4).
        <Card className="h-96 flex flex-col items-center justify-center text-center text-ui-text-muted">
          <p className="font-medium text-ui-text-secondary">{t("planning.page.emptyTitle")}</p>
          <p className="mt-1 max-w-md text-sm">{t("planning.page.emptyText")}</p>
          <ButtonLink to="/planning/new" className="mt-4">
            {t("planning.page.newButton")}
          </ButtonLink>
        </Card>
      ) : filteredPlannings.length === 0 ? (
        <Card className="h-96 flex flex-col items-center justify-center text-ui-text-muted">
          <p className="mb-3">{t("planning.page.noMatch")}</p>
          {(activeCount > 0 || activeTab !== "All") && (
            <Button variant="accent-text" size="inline" onClick={clearAllFilters}>
              {t("ideas.filters.clear")}
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredPlannings.map((planning, index) => (
            <PlanningCard key={planning.id} planning={planning} data-tour={index === 0 ? "planning-card" : undefined} />
          ))}
        </div>
      )}
      </div>
      {detailPanel}
    </div>
  );
}