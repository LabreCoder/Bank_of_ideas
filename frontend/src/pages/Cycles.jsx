import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cycleApi } from "../services/cycle";
import { useList, useListsStatus } from "../services/queries";
import ErrorBanner from "../components/Default/ErrorBanner";
import { useAuth } from "../context/AuthContext";
import CycleRow from "../components/Cycle/CycleRow";
import CycleFormModal from "../components/Cycle/CycleFormModal";
import CycleDetailPage from "../components/Cycle/CycleDetailPage";
import CycleFilterBar from "../components/Cycle/Filters/CycleFilterBar";
import ScopeToggle from "../components/auth/ScopeToggle";
import ConfirmDialog from "../components/Default/ConfirmDialog";
import { useCycleFilters } from "../hooks/useCycleFilters";
import { applyCycleFilters } from "../utils/cycleFilters";
import { cycleSubtitle } from "../utils/cycleStatus";
import { Button } from "../components/ui";
import { usePageTitle } from "../hooks/usePageTitle";
import HelpTip from "../components/onboarding/HelpTip";
import { useToast } from "../context/ToastContext";

function assignResultMessage(t, { assigned, still_unassigned: stillUnassigned }) {
  return t("cycles.page.assignResult", { count: assigned, still: stillUnassigned });
}

export default function Cycles() {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  // Cached lists (services/queries.js): when coming back to Cycles, they show up
  // immediately and are refreshed in the background. setCycles updates the cache.
  const [cycles, setCycles, cyclesQuery] = useList("cycle");
  const [plannings, , planningsQuery] = useList("planning");
  const { loading, loadError, refetch } = useListsStatus([cyclesQuery, planningsQuery], t("cycles.page.loadError"));
  // Error from an action (e.g. "Assign old cycles").
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  // UX review D-5: "+ New → Cycle" and the C key arrive as /cycle?new=1: open the form, then drop
  // the parameter so Back / a reload doesn't open it again.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setIsCreateOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);
  // UC-18 passo 5 (admin): "Assign old cycles".
  const [confirmingAssign, setConfirmingAssign] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignResult, setAssignResult] = useState(null);
  // /cycle/:cycleId opens the cycle detail (a work screen, not a modal).
  const { cycleId } = useParams();
  const navigate = useNavigate();
  const titleCycle = cycleId ? cycles.find((c) => String(c.id) === cycleId) : null;
  usePageTitle(titleCycle?.name || t("cycles.page.title"));
  const { notify } = useToast();

  const { filters, updateFilter, resetFilters } = useCycleFilters();

  // Filter and sort (default: start_date ascending, a "timeline" effect) are
  // applied before the split. Previous is kept apart from On Course so
  // finished cycles don't mix with the ones still running;
  // the split preserves the incoming order.
  const visibleCycles = useMemo(
    () => applyCycleFilters(cycles, filters),
    [cycles, filters]
  );

  // D09: planningId -> cycles it already belongs to (to warn when linking).
  const planningCycleNames = useMemo(() => {
    const map = new Map();
    for (const cycle of cycles) {
      for (const planning of cycle.plannings ?? []) {
        if (!map.has(planning.id)) map.set(planning.id, []);
        map.get(planning.id).push({ id: cycle.id, name: cycle.name });
      }
    }
    return map;
  }, [cycles]);

  // UC-19: other people's cycles that contain a planning of mine are kept apart, read-only.
  const ownCycles = useMemo(
    () => visibleCycles.filter((c) => c.can_edit !== false),
    [visibleCycles]
  );

  const othersCycles = useMemo(
    () => visibleCycles.filter((c) => c.can_edit === false),
    [visibleCycles]
  );

  const activeCycles = useMemo(
    () => ownCycles.filter((c) => c.status !== "Finished"),
    [ownCycles]
  );

  const finishedCycles = useMemo(
    () => ownCycles.filter((c) => c.status === "Finished"),
    [ownCycles]
  );

  const unassignedCount = useMemo(
    () => cycles.filter((c) => c.owner_user_id == null).length,
    [cycles]
  );

  // UX review (UX-10): adding plannings happens on the cycle page, so a new cycle opens there.
  const handleCreated = (newCycle) => {
    setCycles((prev) => [newCycle, ...prev]);
    setIsCreateOpen(false);
    notify({ message: t("cycles.toast.created") });
    if (newCycle?.id != null) navigate(`/cycle/${newCycle.id}`);
  };

  const handleUpdated = (updatedCycle) => {
    setCycles((prev) =>
      prev.map((c) => (c.id === updatedCycle.id ? updatedCycle : c))
    );
  };

  // Deleted, or someone else's cycle that my last planning left: drops from the list.
  const handleDeleted = (deletedId) => {
    setCycles((prev) => prev.filter((c) => c.id !== deletedId));
  };

  const handleAssign = async () => {
    setAssigning(true);
    setError(null);
    try {
      const result = await cycleApi.assignUnowned();
      setAssignResult(result);
      await cyclesQuery.refetch({ cancelRefetch: false });
    } catch (err) {
      setError(err.message || t("cycles.page.assignError"));
    } finally {
      setAssigning(false);
      setConfirmingAssign(false);
    }
  };

  if (cycleId) {
    const current = cycles.find((c) => String(c.id) === cycleId);
    if (loading) return <p className="text-sm text-ui-text-muted">{t("cycles.page.loadingOne")}</p>;
    if (!current) {
      return (
        <div className="rounded-lg border border-dashed border-ui-border bg-ui-surface-2 py-12 text-center">
          <p className="mb-3 text-sm text-ui-text-muted">{error || t("cycles.page.notFound")}</p>
          <Link to="/cycle" className="text-sm text-ui-accent hover:text-ui-accent-strong">
            {t("cycles.page.backToCycles")}
          </Link>
        </div>
      );
    }
    return (
      <CycleDetailPage
        cycle={current}
        availablePlannings={plannings}
        planningCycleNames={planningCycleNames}
        onUpdated={handleUpdated}
        onDeleted={handleDeleted}
      />
    );
  }

  // Tour target (C-02/C-04): only the first row on the screen, as CycleRow says
  // (the sections appear in this order: On Course, Previous, the others').
  const firstCycleId = [...activeCycles, ...finishedCycles, ...othersCycles][0]?.id;

  const renderSection = (title, sectionCycles, emptyMessage, note = null) => (
    <div className="mb-8">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ui-text-muted">
          {title}
        </h3>
        <span className="shrink-0 text-xs text-ui-text-muted">
          {t("cycles.page.sectionCount", { count: sectionCycles.length })}
        </span>
      </div>
      {note && <p className="mb-2 text-xs text-ui-text-muted">{note}</p>}

      {sectionCycles.length === 0 ? (
        <div className="text-center py-8 bg-ui-surface-2 rounded-lg border border-dashed border-ui-border">
          <p className="text-sm text-ui-text-muted">{emptyMessage}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sectionCycles.map((cycle) => (
            <CycleRow
              key={cycle.id}
              cycle={cycle}
              showOwner={isAdmin}
              data-tour={cycle.id === firstCycleId ? "cycle-row" : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <header className="min-w-0">
          {/* UX review (UX-24): what the statuses mean, next to the title. */}
          <h1 className="flex items-center gap-2 text-xl font-semibold text-ui-text-primary">
            {t("cycles.page.title")}
            <HelpTip label={t("cycles.page.statusHelpLabel")}>{t("cycles.page.statusHelp")}</HelpTip>
          </h1>
          <p className="num mt-1 text-sm text-ui-text-secondary" aria-live="polite">
            {loading ? t("cycles.page.loadingList") : loadError ? null : cycleSubtitle(cycles)}
          </p>
        </header>
        <div className="flex flex-wrap items-center gap-3">
          <ScopeToggle />
          {isAdmin && unassignedCount > 0 && (
            <Button
              variant="secondary"
              onClick={() => setConfirmingAssign(true)}
              disabled={assigning}
              className="shrink-0"
            >
              {t("cycles.page.assignOld")}
            </Button>
          )}
          <Button onClick={() => setIsCreateOpen(true)} className="shrink-0" data-tour="new-cycle">
            {t("cycles.page.newButton")}
          </Button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadError ? refetch : undefined} />

      {assignResult && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-status-blue-border bg-status-blue-bg p-3 text-sm text-status-blue-fg"
        >
          <span className="min-w-0 flex-1 basis-56">{assignResultMessage(t, assignResult)}</span>
          <Button variant="secondary" size="xs" onClick={() => setAssignResult(null)}>
            {t("cycles.page.dismiss")}
          </Button>
        </div>
      )}

      {/* data-tour: tour targets (docs/tours-and-help/04-plan-and-execution.md §9). */}
      <div data-tour="cycle-list">
      {loading ? (
        <p className="text-sm text-ui-text-muted">{t("cycles.page.loadingList")}</p>
      ) : loadError ? null : cycles.length === 0 ? (
        <div className="text-center py-12 px-4 bg-ui-surface-2 rounded-lg border border-dashed border-ui-border">
          <p className="text-sm font-medium text-ui-text-secondary">{t("cycles.page.emptyTitle")}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ui-text-muted">
            {t("cycles.page.emptyText")}
          </p>
        </div>
      ) : (
        <>
          <div data-tour="cycle-filters">
          <CycleFilterBar
            cycles={cycles}
            filters={filters}
            onChange={updateFilter}
            onReset={resetFilters}
          />
          </div>

          {visibleCycles.length === 0 ? (
            <div className="text-center py-12 bg-ui-surface-2 rounded-lg border border-dashed border-ui-border">
              <p className="text-sm text-ui-text-muted mb-3">
                {t("cycles.page.noMatch")}
              </p>
              <Button variant="accent-text" size="inline" onClick={resetFilters}>
                {t("cycles.page.clearFilters")}
              </Button>
            </div>
          ) : (
            <>
              {/* Someone who only has other people's cycles doesn't see an empty "On Course" on top. */}
              {/* UX review (UX-24): with a status filter on, an empty "Active" box says nothing. */}
              {(ownCycles.length > 0 || othersCycles.length === 0) &&
                !(filters.statuses.length > 0 && activeCycles.length === 0) &&
                renderSection(t("cycles.page.onCourse"), activeCycles, t("cycles.page.onCourseEmpty"))}

              {/* The "Previous" section disappears when there are no finished cycles:
                  there is no point in showing an empty header. */}
              {finishedCycles.length > 0 && renderSection(t("cycles.page.previous"), finishedCycles, "")}

              {othersCycles.length > 0 &&
                renderSection(
                  t("cycles.page.others"),
                  othersCycles,
                  "",
                  t("cycles.page.othersNote")
                )}
            </>
          )}
        </>
      )}
      </div>

      {isCreateOpen && (
        <CycleFormModal
          onClose={() => setIsCreateOpen(false)}
          onCreated={handleCreated}
        />
      )}

      <ConfirmDialog
        open={confirmingAssign}
        title={t("cycles.page.assignTitle")}
        message={
          <>
            <p>
              {t("cycles.page.assignText")}
            </p>
            <p className="mt-2">{t("cycles.page.assignTie")}</p>
          </>
        }
        confirmLabel={t("cycles.page.assignConfirm")}
        tone="primary"
        busy={assigning}
        onConfirm={handleAssign}
        onCancel={() => setConfirmingAssign(false)}
      />
    </div>
  );
}
