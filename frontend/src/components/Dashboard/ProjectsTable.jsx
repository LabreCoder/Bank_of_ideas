import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getCategoryColor } from "../../utils/categoryColors";
import { formatDueLabel, isOverdue } from "../../utils/dashboardMetrics";
import { stageFromPlanningStatus } from "../../utils/stage";
import { StageChip } from "../ui";

const MAX_ROWS = 4;
const GRID_COLUMNS = "md:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_6rem_10rem]";

function nextStepLabel(row, t) {
  if (row.nextStep) return t("dashboard.projects.next", { text: row.nextStep });
  return row.total > 0 ? t("dashboard.projects.allDone") : t("dashboard.projects.noChecklist");
}

export default function ProjectsTable({ rows, colorMap, onOpenPlanning }) {
  const { t } = useTranslation();
  const visibleRows = rows.slice(0, MAX_ROWS);

  return (
    <section className="panel" aria-labelledby="projects-title" data-tour="projects">
      <h3 id="projects-title" className="panel-title">
        {t("dashboard.projects.title")} <small>{t("dashboard.projects.subtitle")}</small>
        <Link to="/planning" className="ml-auto text-xs font-normal text-ui-accent hover:underline">
          {t("dashboard.projects.allPlans", { total: rows.length })}
        </Link>
      </h3>

      {visibleRows.length === 0 ? (
        <p className="p-4 text-sm text-ui-text-muted">{t("dashboard.projects.empty")}</p>
      ) : (
        <div className="px-4">
          <div
            className={`hidden gap-4 border-b border-ui-border py-2 text-xs text-ui-text-muted md:grid ${GRID_COLUMNS}`}
          >
            <span>{t("dashboard.projects.colProject")}</span>
            <span>{t("dashboard.projects.colChecklist")}</span>
            <span>{t("dashboard.projects.colDue")}</span>
            <span>{t("dashboard.projects.colStage")}</span>
          </div>

          <ul className="divide-y divide-ui-border">
            {visibleRows.map((row) => {
              const color = getCategoryColor(colorMap, row.categoryId);
              const overdue = isOverdue(row.planning);
              return (
                <li key={row.planning.id}>
                  <button
                    type="button"
                    onClick={() => onOpenPlanning(row.planning.id)}
                    className={`grid w-full grid-cols-2 items-center gap-x-4 gap-y-2 py-3 text-left transition-colors hover:bg-ui-surface-2/60 ${GRID_COLUMNS}`}
                  >
                    <div className="col-span-2 min-w-0 md:col-span-1">
                      <p className="flex items-center gap-2 text-sm font-medium text-ui-text-primary">
                        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                        <span className="truncate">{row.planning.idea.name}</span>
                      </p>
                      <p className="mt-0.5 truncate pl-4 text-xs text-ui-text-muted">{nextStepLabel(row, t)}</p>
                    </div>

                    <div className="min-w-0">
                      <div className="num flex justify-between text-xs text-ui-text-muted">
                        <span>{row.done}/{row.total}</span>
                        <span>{row.pct}%</span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-ui-surface-2">
                        <div className="h-full rounded-full" style={{ width: `${row.pct}%`, backgroundColor: color }} />
                      </div>
                    </div>

                    <span className={`num text-xs ${overdue ? "font-medium text-status-rose-fg" : "text-ui-text-secondary"}`}>
                      {formatDueLabel(row.planning.due_date)}
                      {overdue && ` · ${t("dashboard.projects.late")}`}
                    </span>

                    <StageChip stage={stageFromPlanningStatus(row.planning.status)} status={row.planning.status} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
