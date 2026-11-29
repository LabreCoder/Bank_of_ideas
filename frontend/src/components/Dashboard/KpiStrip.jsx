import { pad2 } from "../../utils/dashboardMetrics";

function Kpi({ label, value, note, caption }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <p className="text-xs text-ui-text-secondary">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="num text-2xl font-medium text-ui-text-primary">{value}</span>
        {note && <span className="num text-xs text-ui-text-muted">{note}</span>}
      </p>
      <p className="mt-0.5 text-xs text-ui-text-muted">{caption}</p>
    </div>
  );
}

export default function KpiStrip({ kpis }) {
  return (
    <section
      aria-label="Key numbers"
      className="panel grid grid-cols-2 lg:grid-cols-4 [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-ui-border [&>*:nth-child(even)]:border-l [&>*:nth-child(even)]:border-ui-border lg:[&>*]:border-t-0 lg:[&>*:not(:first-child)]:border-l"
    >
      <Kpi
        label="Ideas in your bank"
        value={pad2(kpis.bankCount)}
        caption={`Across ${kpis.categoriesCount} ${kpis.categoriesCount === 1 ? "category" : "categories"}`}
      />
      <Kpi
        label="Ideas in progress"
        value={pad2(kpis.executionCount)}
        note={`${kpis.executionPct}% of bank`}
        caption="Actively moving toward a launch"
      />
      <Kpi
        label="Checklist completion"
        value={`${kpis.checklistPct}%`}
        caption={`${kpis.doneItems} of ${kpis.totalItems} tasks done`}
      />
      <Kpi
        label="Upcoming deadlines"
        value={pad2(kpis.upcomingCount)}
        note="Next 7 days"
        caption="Open plannings due soon"
      />
    </section>
  );
}
