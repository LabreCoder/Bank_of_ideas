import { useState, useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { cycleApi } from "../services/cycle";
import { planningApi } from "../services/planning";
import CycleRow from "../components/Cycle/CycleRow";
import CycleFormModal from "../components/Cycle/CycleFormModal";
import CycleDetailPage from "../components/Cycle/CycleDetailPage";
import CycleFilterBar from "../components/Cycle/Filters/CycleFilterBar";
import { useCycleFilters } from "../hooks/useCycleFilters";
import { applyCycleFilters } from "../utils/cycleFilters";
import { cycleSubtitle } from "../utils/cycleStatus";
import { Button } from "../components/ui";

export default function Cycles() {
  const [cycles, setCycles] = useState([]);
  const [plannings, setPlannings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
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

  const activeCycles = useMemo(
    () => visibleCycles.filter((c) => c.status !== "Finished"),
    [visibleCycles]
  );

  const finishedCycles = useMemo(
    () => visibleCycles.filter((c) => c.status === "Finished"),
    [visibleCycles]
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

  const handleDeleted = (deletedId) => {
    setCycles((prev) => prev.filter((c) => c.id !== deletedId));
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

  const renderSection = (title, sectionCycles, emptyMessage) => (
    <div className="mb-8">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ui-text-muted">
          {title}
        </h3>
        <span className="text-xs text-ui-text-muted">
          {sectionCycles.length} {sectionCycles.length === 1 ? "cycle" : "cycles"}
        </span>
      </div>

      {sectionCycles.length === 0 ? (
        <div className="text-center py-8 bg-ui-surface-2 rounded-lg border border-dashed border-ui-border">
          <p className="text-sm text-ui-text-muted">{emptyMessage}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sectionCycles.map((cycle) => (
            <CycleRow key={cycle.id} cycle={cycle} />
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
        <Button onClick={() => setIsCreateOpen(true)} className="shrink-0">
          + New Cycle
        </Button>
      </div>

      {error && (
        <div className="bg-status-red-bg border border-status-red-border text-status-red-fg text-sm rounded-md p-3 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ui-text-muted">Loading cycles...</p>
      ) : cycles.length === 0 ? (
        <div className="text-center py-12 bg-ui-surface-2 rounded-lg border border-dashed border-ui-border">
          <p className="text-sm text-ui-text-muted">No cycles created yet.</p>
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
              {renderSection("On Course", activeCycles, "No cycles currently in progress.")}

              {/* A seção "Previous" some quando não há ciclos finalizados:
                  não faz sentido mostrar um cabeçalho vazio. */}
              {finishedCycles.length > 0 && renderSection("Previous", finishedCycles, "")}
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
    </div>
  );
}
