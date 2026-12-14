import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ideasApi } from "../services/ideas";
import { useList, useListsStatus } from "../services/queries";
import ErrorBanner from "../components/Default/ErrorBanner";
import IdeaCard from "../components/Ideas/IdeaCard";
import IdeaFormPanel from "../components/Ideas/IdeaFormPanel";
import IdeaDetailPanel from "../components/Ideas/IdeaDetailPanel";
import IdeaFilterBar from "../components/Filters/IdeaFilterBar";
import NotFoundMessage from "../components/Default/NotFoundMessage";
import ScopeToggle from "../components/auth/ScopeToggle";
import { Button, ButtonLink, StageGlyph } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { buildCategoryColorMap, getCategoryColor } from "../utils/categoryColors";
import { useIdeaFilters } from "../hooks/useIdeaFilters";
import { useGoBack } from "../hooks/useGoBack";
import { usePageTitle } from "../hooks/usePageTitle";
import HelpTip from "../components/onboarding/HelpTip";
import { useToast } from "../context/ToastContext";
import { matchesIdeaFilters } from "../utils/ideaFilters";
import { STAGE_ORDER, ideaStage, planningStatusByIdea } from "../utils/stage";
import { stageLabel } from "../utils/labels";

// Filters coming from the URL (e.g. Settings -> "Show the N ideas"): ?category=<id>&owner=<id>.
// In that case inactive ones are shown too, to find every idea to reassign.
function filtersFromParams(params) {
  const start = {};
  const category = params.get("category");
  const owner = params.get("owner");
  if (category && /^\d+$/.test(category)) start.categoryId = category;
  if (owner && /^\d+$/.test(owner)) start.ownerId = owner;
  if (start.categoryId || start.ownerId) start.active = "";
  return start;
}

// M4 — empty state that teaches (docs/tours-and-help/02-specification.md §2.4).
// kind: "none" (no ideas, no filters) | "inactive" (there are only inactive ideas and
// "Show inactive" is off) | "filtered" (the filters hid everything).
function IdeasEmptyState({ kind, onClearFilters, onShowArchived }) {
  const { t } = useTranslation();
  if (kind === "none") {
    return (
      <div className="text-center text-ui-text-muted py-20">
        <p className="font-medium text-ui-text-secondary">{t("ideas.empty.noneTitle")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm">
          {t("ideas.empty.noneText")}
        </p>
        <ButtonLink to="/ideas/new" className="mt-4">
          {t("ideas.empty.newIdea")}
        </ButtonLink>
      </div>
    );
  }
  if (kind === "inactive") {
    return (
      // UX review (UX-42): the message names the switch, so it also offers it as a button.
      <div className="text-center text-ui-text-muted py-20">
        <p className="mb-3">{t("ideas.empty.inactive")}</p>
        <Button variant="accent-text" size="inline" onClick={onShowArchived}>
          {t("ideas.filters.showInactive")}
        </Button>
      </div>
    );
  }
  return (
    <div className="text-center text-ui-text-muted py-20">
      <p className="mb-3">{t("ideas.empty.filtered")}</p>
      <Button variant="accent-text" size="inline" onClick={onClearFilters}>
        {t("ideas.filters.clear")}
      </Button>
    </div>
  );
}

// D02: list (/ideas), creation (/ideas/new) and detail (/ideas/:id) come from the URL.
export default function Ideas() {
  const { t } = useTranslation();
  const { ideaId: ideaParam } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { goBack } = useGoBack("/ideas");
  const { user, isAdmin } = useAuth();
  // UC-15: a member sees the notice while there are old ideas without an account, which only admins see.
  const showLegacyNotice = !isAdmin && user?.legacy_ideas_pending === true;

  const isCreate = ideaParam === "new";
  const detailId = ideaParam && !isCreate ? Number(ideaParam) : null;
  const invalidParam = Boolean(ideaParam) && !isCreate && !Number.isInteger(detailId);

  // Cached lists (services/queries.js): when coming back to Ideas, they show up
  // immediately and are refreshed in the background. setIdeas/setPlannings update the cache.
  const [ideas, setIdeas, ideasQuery] = useList("ideas");
  const [categories, , categoriesQuery] = useList("category");
  const [owners, , ownersQuery] = useList("owner");
  const [plannings, setPlannings, planningsQuery] = useList("planning");
  const { loading, loadError, refetch } = useListsStatus(
    [ideasQuery, categoriesQuery, ownersQuery, planningsQuery],
    t("ideas.page.loadError")
  );
  // Error from an action (e.g. activate/deactivate) or from the idea opened via the URL.
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;
  // Idea fetched by id (GET /ideas/{id}) when the URL is opened directly.
  const [fetchedIdea, setFetchedIdea] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const listedIdea = detailId ? ideas.find((i) => i.id === detailId) : null;
  const viewingIdea = listedIdea ?? (fetchedIdea?.id === detailId ? fetchedIdea : null);

  useEffect(() => {
    setNotFound(false);
    if (!detailId || listedIdea) return undefined;
    let cancelled = false;
    ideasApi
      .get(detailId)
      .then((idea) => !cancelled && setFetchedIdea(idea))
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message || t("ideas.page.loadIdeaError"));
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, Boolean(listedIdea)]); // eslint-disable-line react-hooks/exhaustive-deps
  usePageTitle(isCreate ? t("ideas.form.title") : viewingIdea?.name || t("ideas.page.title"));
  const { notify } = useToast();
  // UX review (UX-03): the idea just created is highlighted and scrolled to on the list.
  const [highlightId, setHighlightId] = useState(null);
  useEffect(() => {
    if (highlightId == null) return undefined;
    const timer = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  // Local filters (default: active ideas only)
  // UX review (UX-35): the Dashboard funnel links here with ?stage=<key>.
  const [activeTab, setActiveTab] = useState(() => {
    const stage = searchParams.get("stage");
    return STAGE_ORDER.includes(stage) ? stage : "All";
  });
  const { filters, setFilters, updateFilter, resetFilters, activeCount } = useIdeaFilters(
    {},
    filtersFromParams(searchParams)
  );
  // If the URL changes while the page is already open, apply the new filters.
  const paramsKey = searchParams.toString();
  useEffect(() => {
    const start = filtersFromParams(searchParams);
    if (Object.keys(start).length) setFilters((prev) => ({ ...prev, ...start }));
  }, [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const planningByIdeaId = useMemo(() => {
    const map = new Map();
    for (const planning of plannings) {
      map.set(planning.idea.id, planning);
    }
    return map;
  }, [plannings]);

  // Stage of each idea, derived from the planning status.
  const statusByIdea = useMemo(() => planningStatusByIdea(plannings), [plannings]);
  const stageOf = (idea) => ideaStage(idea, statusByIdea.get(idea.id));
  // Due date of each idea's planning and stable category color (card footer).
  const planningByIdea = useMemo(() => new Map(plannings.map((p) => [p.idea_id ?? p.idea?.id, p])), [plannings]);
  const categoryColors = useMemo(() => buildCategoryColorMap(categories), [categories]);

  // Counters for the stage tabs (respect the other filters, except the tab itself)
  const tabs = useMemo(() => {
    const base = ideas.filter((idea) => matchesIdeaFilters(idea, filters));
    const counts = Object.fromEntries(STAGE_ORDER.map((s) => [s, 0]));
    for (const idea of base) counts[ideaStage(idea, statusByIdea.get(idea.id))] += 1;
    return [
      { value: "All", label: t("ideas.tabs.all"), count: base.length },
      ...STAGE_ORDER.map((stage) => ({ value: stage, label: stageLabel(stage), count: counts[stage], icon: <StageGlyph stage={stage} /> })),
    ];
  }, [ideas, filters, statusByIdea, t]);

  const filteredIdeas = useMemo(() => {
    return ideas.filter((idea) => {
      if (activeTab !== "All" && ideaStage(idea, statusByIdea.get(idea.id)) !== activeTab) return false;
      return matchesIdeaFilters(idea, filters);
    });
  }, [ideas, activeTab, filters, statusByIdea]);

  // Which empty state to show when the filtered list is empty (M4).
  const hasFilters = activeCount > 0 || activeTab !== "All";
  const emptyKind =
    ideas.length === 0 && !hasFilters
      ? "none"
      : ideas.length > 0 && filters.active === "true" && ideas.every((i) => !i.is_active)
        ? "inactive"
        : "filtered";
  // UX review (UX-07): both "Clear filters" buttons (bar and empty state) reset the stage
  // tab too, and a tab other than "All" counts as a filter, so the bar's button shows up.
  const clearAllFilters = () => {
    resetFilters();
    setActiveTab("All");
  };

  // Live subtitle (active ideas only; drafts = waiting for a plan)
  const summary = useMemo(() => {
    const active = ideas.filter((i) => i.is_active);
    const stages = active.map((i) => ideaStage(i, statusByIdea.get(i.id)));
    const inProgress = stages.filter((s) => s === "progress").length;
    const drafts = stages.filter((s) => s === "draft").length;
    return t("ideas.page.summary", {
      ideas: t("ideas.page.ideaCount", { count: active.length }),
      inProgress,
      drafts,
    });
  }, [ideas, statusByIdea, t]);

  // UX review (UX-03): say it was created, offer to open it, and show it on the list.
  const handleCreate = async (payload) => {
    const created = await ideasApi.create(payload);
    setIdeas((prev) => [created, ...prev]);
    setHighlightId(created.id);
    notify({
      message: t("ideas.toast.created"),
      action: { label: t("common.toast.open"), onClick: () => navigate(`/ideas/${created.id}`) },
    });
    goBack();
  };

  const handleIdeaUpdated = (updated) => {
    setIdeas((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    setFetchedIdea((current) => (current?.id === updated.id ? updated : current));
  };

  // A member handed the idea to someone else and can no longer see it (UC-15): it leaves
  // the list (along with its planning) and goes back to Ideas.
  const handleLostAccess = (idea) => {
    setIdeas((prev) => prev.filter((i) => i.id !== idea.id));
    setPlannings((prev) => prev.filter((p) => (p.idea_id ?? p.idea?.id) !== idea.id));
    setFetchedIdea((current) => (current?.id === idea.id ? null : current));
    navigate(`/ideas${window.location.search}`);
  };

  // UX review (UX-03, UX-28): a toast says what happened and offers "Undo"; an error is thrown
  // back to the drawer, which shows it (the page banner sat hidden behind the drawer).
  const handleToggleActive = async (idea, { undoable = true } = {}) => {
    const updated = await ideasApi.toggleActive(idea.id);
    handleIdeaUpdated(updated);
    notify({
      message: updated.is_active ? t("ideas.toast.activated") : t("ideas.toast.deactivated"),
      action: undoable
        ? {
            label: t("common.toast.undo"),
            onClick: () =>
              handleToggleActive(updated, { undoable: false }).catch((err) =>
                notify({ tone: "error", message: err.message || t("ideas.page.toggleError") })
              ),
          }
        : null,
    });
    return updated;
  };

  // ----------------------------------------------------
  // CONDITIONAL RENDERING OF THE CURRENT SCREEN
  // ----------------------------------------------------

  if (invalidParam || (detailId && notFound)) {
    return <NotFoundMessage title={t("ideas.page.notFound")} listPath="/ideas" listLabel={t("ideas.page.title")} />;
  }

  if (isCreate) {
    return (
      <IdeaFormPanel
        categories={categories}
        owners={owners}
        backLabel={t("ideas.page.title")}
        initialName={searchParams.get("name") || ""}
        onClose={goBack}
        onSubmit={handleCreate}
      />
    );
  }

  // Stage 2 (as in the prototype): the detail opens as a side drawer over the
  // list, keeping the /ideas/:id URL. Closing goes back to the list.
  // Closing always stays in Ideas (keeps the URL filters, e.g. ?category=).
  // UX review (UX-26): back through the history (to the planning page after "View idea", to the
  // list otherwise); with no history inside the app, to /ideas.
  const closeDetail = () => goBack();
  const drawer =
    detailId && viewingIdea ? (
      <IdeaDetailPanel
        key={viewingIdea.id}
        idea={viewingIdea}
        planning={planningByIdeaId.get(viewingIdea.id) || null}
        planningsLoaded={!loading}
        stage={stageOf(viewingIdea)}
        showInactive={filters.active !== "true"}
        categories={categories}
        owners={owners}
        onClose={closeDetail}
        onUpdated={handleIdeaUpdated}
        onToggleActive={handleToggleActive}
        onLostAccess={handleLostAccess}
      />
    ) : null;

  // Default view: list of ideas
  return (
    <div className="animate-fade-in pb-10">
      {/* Header */}
      {/* "+ New idea" (2026-12-07): moved here from the top bar, like "+ New Planning" on Planning. */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4" data-tour="ideas-header">
        <header className="min-w-0">
          {/* UX review (UX-43): what the stage on each card means (the funnel's help text). */}
          <h1 className="flex items-center gap-2 text-xl font-semibold text-ui-text-primary">
            {t("ideas.page.title")}
            <HelpTip label={t("dashboard.funnel.helpLabel")}>{t("dashboard.funnel.help")}</HelpTip>
          </h1>
          <p className="num mt-1 text-sm text-ui-text-secondary" aria-live="polite">
            {loading ? t("ideas.page.loading") : loadError ? null : summary}
            {/* UX review (UX-44): with filters on, the subtitle also says how many are shown. */}
            {!loading && !loadError && hasFilters && (
              <>
                {" · "}
                {t("common.showingOf", {
                  shown: filteredIdeas.length,
                  // Same base as the summary: archived ideas count only when they are shown.
                  total: filters.active === "true" ? ideas.filter((i) => i.is_active).length : ideas.length,
                })}
              </>
            )}
          </p>
        </header>
        <div className="flex flex-wrap items-center gap-3">
          <ScopeToggle />
          <ButtonLink to="/ideas/new" className="shrink-0" data-tour="new-idea">
            {t("ideas.page.newIdea")}
          </ButtonLink>
        </div>
      </div>

      {showLegacyNotice && (
        <p
          role="note"
          className="mb-4 rounded-md border border-ui-border bg-ui-surface-2 px-3 py-2 text-sm text-ui-text-secondary"
        >
          {t("ideas.page.legacyNotice")}
        </p>
      )}

      {/* data-tour: tour targets (docs/tours-and-help/04-plan-and-execution.md §9).
          UX review (UX-45): after a failed load the filters (and their zero counts) are hidden. */}
      <div data-tour="idea-filters" hidden={Boolean(loadError)}>
        <IdeaFilterBar
          tabs={{ items: tabs, active: activeTab, onChange: setActiveTab }}
          categories={categories}
          owners={owners}
          filters={filters}
          onChange={updateFilter}
          onClear={clearAllFilters}
          activeCount={activeCount + (activeTab !== "All" ? 1 : 0)}
        />
      </div>

      <ErrorBanner message={error} onRetry={loadError ? refetch : undefined} />

      {/* Ideas grid */}
      <div data-tour="ideas-list">
      {loading ? (
        <div className="text-center text-ui-text-muted py-20">{t("ideas.page.loading")}</div>
      ) : loadError ? null : filteredIdeas.length === 0 ? (
        <IdeasEmptyState
          kind={emptyKind}
          onClearFilters={clearAllFilters}
          onShowArchived={() => updateFilter("active", "")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredIdeas.map((idea, index) => (
            <IdeaCard
              key={idea.id}
              data-tour={index === 0 ? "idea-card" : undefined}
              idea={idea}
              stage={stageOf(idea)}
              planningStatus={statusByIdea.get(idea.id)}
              dueDate={planningByIdea.get(idea.id)?.due_date}
              categoryColor={idea.category ? getCategoryColor(categoryColors, idea.category.id) : null}
              onOpen={(i) => navigate(`/ideas/${i.id}`)}
              highlighted={idea.id === highlightId}
            />
          ))}
        </div>
      )}
      </div>
      {detailId && !viewingIdea && (
        <p role="status" className="mt-4 text-sm text-ui-text-muted">{error || t("ideas.page.loadingIdea")}</p>
      )}
      {drawer}
    </div>
  );
}