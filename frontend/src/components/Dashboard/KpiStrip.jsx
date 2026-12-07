import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  return (
    <section
      aria-label={t("dashboard.kpis.label")}
      className="panel grid grid-cols-2 lg:grid-cols-4 [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-ui-border [&>*:nth-child(even)]:border-l [&>*:nth-child(even)]:border-ui-border lg:[&>*]:border-t-0 lg:[&>*:not(:first-child)]:border-l"
    >
      <Kpi
        label={t("dashboard.kpis.bank")}
        value={pad2(kpis.bankCount)}
        caption={t("dashboard.kpis.across", { count: kpis.categoriesCount })}
      />
      <Kpi
        label={t("dashboard.kpis.inProgress")}
        value={pad2(kpis.executionCount)}
        note={t("dashboard.kpis.pctOfBank", { pct: kpis.executionPct })}
        caption={t("dashboard.kpis.inProgressCaption")}
      />
      <Kpi
        label={t("dashboard.kpis.checklist")}
        value={`${kpis.checklistPct}%`}
        caption={t("dashboard.kpis.tasksDone", { done: kpis.doneItems, total: kpis.totalItems })}
      />
      <Kpi
        label={t("dashboard.kpis.upcoming")}
        value={pad2(kpis.upcomingCount)}
        note={t("dashboard.kpis.next7")}
        caption={t("dashboard.kpis.upcomingCaption")}
      />
    </section>
  );
}
