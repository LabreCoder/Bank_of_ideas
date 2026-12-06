import { CYCLE_FILTER_ALL, CYCLE_FILTER_NONE } from "../../utils/dashboardMetrics";
import { Select } from "../ui";
import ScopeToggle from "../auth/ScopeToggle";

export default function DashboardHeader({ cycles, cycleFilter, onCycleFilterChange, subtitle }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between" data-tour="dashboard-header">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold text-ui-text-primary">Dashboard</h2>
        {/* Live subtitle: date, active ideas and the week's deliveries. */}
        <p className="num mt-1 text-sm text-ui-text-secondary">{subtitle}</p>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-3 md:shrink-0" data-tour="dashboard-filters">
        {/* Admin only (UC-16); on narrow screens it wraps to the line below. */}
        <ScopeToggle />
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
        {/* "+ New idea" now lives at the top of the app (Topbar). */}
      </div>
    </header>
  );
}
