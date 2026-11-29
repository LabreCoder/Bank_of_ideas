import { CYCLE_FILTER_ALL, CYCLE_FILTER_NONE } from "../../utils/dashboardMetrics";
import { Select } from "../ui";

export default function DashboardHeader({ cycles, cycleFilter, onCycleFilterChange, onNewIdea, subtitle }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold text-ui-text-primary">Dashboard</h2>
        {/* Subtítulo vivo: data, ideias ativas e entregas da semana. */}
        <p className="num mt-1 text-sm text-ui-text-secondary">{subtitle}</p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <Select
          value={cycleFilter}
          onChange={(e) => onCycleFilterChange(e.target.value)}
          aria-label="Filter dashboard by cycle"
          fullWidth={false}
          className="max-w-full sm:max-w-[14rem]"
        >
          <option value={CYCLE_FILTER_ALL}>All cycles</option>
          <option value={CYCLE_FILTER_NONE}>No cycle</option>
          {cycles.map((cycle) => (
            <option key={cycle.id} value={String(cycle.id)}>
              {cycle.name}
            </option>
          ))}
        </Select>
        {/* "+ New idea" agora fica no topo do app (Topbar). */}
      </div>
    </header>
  );
}
