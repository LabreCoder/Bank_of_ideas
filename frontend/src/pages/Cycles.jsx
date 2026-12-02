import { useState, useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { cycleApi } from "../services/cycle";
import { planningApi } from "../services/planning";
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
  const [cycles, setCycles] = useState([]);
  const [plannings, setPlannings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  // UC-18 passo 5 (admin): "Assign old cycles".
  const [confirmingAssign, setConfirmingAssign] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [assignResult, setAssignResult] = useState(null);
  // /cycle/:cycleId abre o detalhe do ciclo (tela de trabalho, não modal).
  const { cycleId } = useParams();

  const { filters, updateFilter, resetFilters } = useCycleFilters();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cyclesData, planningsData] = await Promise.all([
        cycleApi.list(),
        planningApi.list(),
      ]);
      setCycles(cyclesData);
      setPlannings(planningsData);
    } catch (err) {
      setError(err.message || "Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtro e ordenação (padrão: start_date ascendente, efeito de "linha do
  // tempo") são aplicados antes do split. Anteriores fica separado de Em
  // Andamento pra não misturar cycles finalizados com os que ainda rolam;
  // o split preserva a ordem recebida.
  const visibleCycles = useMemo(
    () => applyCycleFilters(cycles, filters),
    [cycles, filters]
  );

  // D09: planningId -> ciclos aos quais ele já pertence (para avisar no vínculo).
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

  // UC-19: ciclos de outra pessoa que contêm planning meu ficam à parte, só leitura.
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

  // Excluído, ou ciclo alheio do qual saiu o último planning meu: some da lista.
  const handleDeleted = (deletedId) => {
    setCycles((prev) => prev.filter((c) => c.id !== deletedId));
  };

  const handleAssign = async () => {
    setAssigning(true);
    setError(null);
    try {
      const result = await cycleApi.assignUnowned();
      setAssignResult(result);
      setCycles(await cycleApi.list());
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
            <CycleRow key={cycle.id} cycle={cycle} showOwner={isAdmin} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div>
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
          <CycleFilterBar
            cycles={cycles}
            filters={filters}
            onChange={updateFilter}
            onReset={resetFilters}
          />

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
              {/* Quem só tem ciclos alheios não vê um "On Course" vazio em cima. */}
              {(ownCycles.length > 0 || othersCycles.length === 0) &&
                renderSection("On Course", activeCycles, "No cycles currently in progress.")}

              {/* A seção "Previous" some quando não há ciclos finalizados:
                  não faz sentido mostrar um cabeçalho vazio. */}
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
