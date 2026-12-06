import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ideasApi } from "../services/ideas";
import { useList, useListsStatus } from "../services/queries";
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
import { matchesIdeaFilters } from "../utils/ideaFilters";
import { STAGES, STAGE_ORDER, ideaStage, planningStatusByIdea } from "../utils/stage";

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
function IdeasEmptyState({ kind, onClearFilters }) {
  if (kind === "none") {
    return (
      <div className="text-center text-ui-text-muted py-20">
        <p className="font-medium text-ui-text-secondary">No ideas yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm">
          Capture anything worth exploring — a video series, a feature, a post. A name is enough to start.
        </p>
        <ButtonLink to="/ideas/new" className="mt-4">
          + New idea
        </ButtonLink>
      </div>
    );
  }
  if (kind === "inactive") {
    return (
      <div className="text-center text-ui-text-muted py-20">
        All your ideas are inactive. Turn on Show inactive to see them.
      </div>
    );
  }
  return (
    <div className="text-center text-ui-text-muted py-20">
      <p className="mb-3">No ideas found with the current filters.</p>
      <Button variant="accent-text" size="inline" onClick={onClearFilters}>
        Clear filters
      </Button>
    </div>
  );
}

// D02: list (/ideas), creation (/ideas/new) and detail (/ideas/:id) come from the URL.
export default function Ideas() {
  const { ideaId: ideaParam } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { goBack, hasInternalHistory } = useGoBack("/ideas");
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
  const { loading, loadError } = useListsStatus(
    [ideasQuery, categoriesQuery, ownersQuery, planningsQuery],
    "It was not possible to load the data."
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
        else setError(err.message || "It was not possible to load the idea.");
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, Boolean(listedIdea)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Local filters (default: active ideas only)
  const [activeTab, setActiveTab] = useState("All");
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
      { value: "All", label: "All", count: base.length },
      ...STAGE_ORDER.map((stage) => ({ value: stage, label: STAGES[stage].label, count: counts[stage], icon: <StageGlyph stage={stage} /> })),
    ];
  }, [ideas, filters, statusByIdea]);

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
  // The empty state's "Clear filters" also resets the stage tab to "All".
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
    return `${active.length} ${active.length === 1 ? "idea" : "ideas"} · ${inProgress} in progress · ${drafts} waiting for a plan`;
  }, [ideas, statusByIdea]);

  const handleCreate = async (payload) => {
    const created = await ideasApi.create(payload);
    setIdeas((prev) => [created, ...prev]);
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

  const handleToggleActive = async (idea) => {
    try {
      const updated = await ideasApi.toggleActive(idea.id);
      handleIdeaUpdated(updated);
      return updated;
    } catch (err) {
      setError(err.message || "It was not possible to update the idea status.");
      return null;
    }
  };

  // ----------------------------------------------------
  // CONDITIONAL RENDERING OF THE CURRENT SCREEN
  // ----------------------------------------------------

  if (invalidParam || (detailId && notFound)) {
    return <NotFoundMessage title="Idea not found" listPath="/ideas" listLabel="Ideas" />;
  }

  if (isCreate) {
    return (
      <IdeaFormPanel
        categories={categories}
        owners={owners}
        backLabel={hasInternalHistory ? "Back" : "Ideas"}
        onClose={goBack}
        onSubmit={handleCreate}
      />
    );
  }

  // Stage 2 (as in the prototype): the detail opens as a side drawer over the
  // list, keeping the /ideas/:id URL. Closing goes back to the list.
  // Closing always stays in Ideas (keeps the URL filters, e.g. ?category=).
  const closeDetail = () => navigate(`/ideas${window.location.search}`);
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
      {/* "+ New idea" lives at the top of the app (Topbar), as in the prototype. */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4" data-tour="ideas-header">
        <header className="min-w-0">
          <h2 className="text-xl font-semibold text-ui-text-primary">Ideas</h2>
          <p className="num mt-1 text-sm text-ui-text-secondary" aria-live="polite">
            {loading ? "Loading ideas..." : summary}
          </p>
        </header>
        <ScopeToggle />
      </div>

      {showLegacyNotice && (
        <p
          role="note"
          className="mb-4 rounded-md border border-ui-border bg-ui-surface-2 px-3 py-2 text-sm text-ui-text-secondary"
        >
          You see ideas you created or own. Ideas from before accounts existed are visible to admins until they're assigned to you.
        </p>
      )}

      {/* data-tour: tour targets (docs/tours-and-help/04-plan-and-execution.md §9). */}
      <div data-tour="idea-filters">
        <IdeaFilterBar
          tabs={{ items: tabs, active: activeTab, onChange: setActiveTab }}
          categories={categories}
          owners={owners}
          filters={filters}
          onChange={updateFilter}
          onClear={resetFilters}
          activeCount={activeCount}
        />
      </div>

      {error && (
        <div className="bg-status-red-bg border border-status-red-border text-status-red-fg text-sm rounded-md p-3 mb-4">
          {error}
        </div>
      )}

      {/* Ideas grid */}
      <div data-tour="ideas-list">
      {loading ? (
        <div className="text-center text-ui-text-muted py-20">Loading ideas...</div>
      ) : filteredIdeas.length === 0 ? (
        <IdeasEmptyState kind={emptyKind} onClearFilters={clearAllFilters} />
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
            />
          ))}
        </div>
      )}
      </div>
      {detailId && !viewingIdea && (
        <p role="status" className="mt-4 text-sm text-ui-text-muted">{error || "Loading idea..."}</p>
      )}
      {drawer}
    </div>
  );
}