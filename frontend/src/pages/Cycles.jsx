import { useState, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { cycleApi } from "../services/cycle";
import { useList, useListsStatus } from "../services/queries";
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

function assignResultMessage({ assigned, still_unassigned: stillUnassigned }) {
  return `${assigned} ${assigned === 1 ? "cycle" : "cycles"} assigned, ${stillUnassigned} still unassigned.`;
}

export default function Cycles() {
  const { isAdmin } = useAuth();
  // Cached lists (services/queries.js): when coming back to Cycles, they show up
  // immediately and are refreshed in the background. setCycles updates the cache.
  const [cycles, setCycles, cyclesQuery] = useList("cycle");
  const [plannings, , planningsQuery] = useList("planning");
  const { loading, loadError } = useListsStatus([cyclesQuery, planningsQuery], "Failed to load data.");
  // Error from an action (e.g. "Assign old cycles").
  const [actionError, setError] = useState(null);
  const error = actionError || loadError;

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  // UC-18 passo 5 (admin): "Assign old cycles".
  const [confirmingAssign, setConfirmingAssign] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignResult, setAssignResult] = useState(null);
  // /cycle/:cycleId opens the cycle detail (a work screen, not a modal).
  const { cycleId } = useParams();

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

  const handleCreated = (newCycle) => {
    setCycles((prev) => [newCycle, ...prev]);
    setIsCreateOpen(false);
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
      setError(err.message || "Failed to assign old cycles.");
    } finally {
      setAssigning(false);
      setConfirmingAssign(false);
    }
  };

  if (cycleId) {
    const current = cycles.find((c) => String(c.id) === cycleId);
    if (loading) return <p className="text-sm text-ui-text-muted">Loading cycle...</p>;
    if (!current) {
      return (
        <div className="rounded-lg border border-dashed border-ui-border bg-ui-surface-2 py-12 text-center">
          <p className="mb-3 text-sm text-ui-text-muted">{error || "This cycle was not found."}</p>
          <Link to="/cycle" className="text-sm text-ui-accent hover:text-ui-accent-strong">
            ← Back to cycles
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
          {sectionCycles.length} {sectionCycles.length === 1 ? "cycle" : "cycles"}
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
          <h2 className="text-xl font-semibold text-ui-text-primary">
            Cycles
          </h2>
          <p className="num mt-1 text-sm text-ui-text-secondary" aria-live="polite">
            {loading ? "Loading cycles..." : cycleSubtitle(cycles)}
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
              Assign old cycles
            </Button>
          )}
          <Button onClick={() => setIsCreateOpen(true)} className="shrink-0" data-tour="new-cycle">
            + New Cycle
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-status-red-bg border border-status-red-border text-status-red-fg text-sm rounded-md p-3 mb-4">
          {error}
        </div>
      )}

      {assignResult && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-status-blue-border bg-status-blue-bg p-3 text-sm text-status-blue-fg"
        >
          <span className="min-w-0 flex-1 basis-56">{assignResultMessage(assignResult)}</span>
          <Button variant="secondary" size="xs" onClick={() => setAssignResult(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* data-tour: tour targets (docs/tours-and-help/04-plan-and-execution.md §9). */}
      <div data-tour="cycle-list">
      {loading ? (
        <p className="text-sm text-ui-text-muted">Loading cycles...</p>
      ) : cycles.length === 0 ? (
        <div className="text-center py-12 px-4 bg-ui-surface-2 rounded-lg border border-dashed border-ui-border">
          <p className="text-sm font-medium text-ui-text-secondary">No cycles yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ui-text-muted">
            A cycle groups the plannings you want to ship in the same stretch of time — a sprint, a month, a quarter.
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
                No cycles match your filters.
              </p>
              <Button variant="accent-text" size="inline" onClick={resetFilters}>
                Clear filters
              </Button>
            </div>
          ) : (
            <>
              {/* Someone who only has other people's cycles doesn't see an empty "On Course" on top. */}
              {(ownCycles.length > 0 || othersCycles.length === 0) &&
                renderSection("On Course", activeCycles, "No cycles currently in progress.")}

              {/* The "Previous" section disappears when there are no finished cycles:
                  there is no point in showing an empty header. */}
              {finishedCycles.length > 0 && renderSection("Previous", finishedCycles, "")}

              {othersCycles.length > 0 &&
                renderSection(
                  "Cycles with your plannings",
                  othersCycles,
                  "",
                  "Cycles owned by other people that include your plannings. They are read-only for you; open one to remove your planning from it."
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
        title="Assign old cycles?"
        message={
          <>
            <p>
              Each unassigned cycle goes to the person who owns most of the plannings in it.
            </p>
            <p className="mt-2">Cycles with a tie, or with no plannings owned by a user, stay "Unassigned".</p>
          </>
        }
        confirmLabel="Assign cycles"
        tone="primary"
        busy={assigning}
        onConfirm={handleAssign}
        onCancel={() => setConfirmingAssign(false)}
      />
    </div>
  );
}
