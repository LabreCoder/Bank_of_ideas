import { useTranslation } from "react-i18next";
import { formatLongDate, formatWeekday } from "../../utils/dateFormat";
import { localDateToKey } from "../../utils/calendar";
import { getChecklistProgress, getDayPlanningEntriesByDate } from "./calendarViewUtils";
import { planningStage } from "./PlanningChip";
import { Button, StageChip, stageCardClass } from "../ui";

export default function CalendarDayView({ dayDate, plannings, onOpenPlanning }) {
  const { t } = useTranslation();
  const dateKey = localDateToKey(dayDate);
  const dayPlannings = getDayPlanningEntriesByDate(plannings, dayDate);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-[13px] font-semibold capitalize text-ui-text-secondary">{formatWeekday(dayDate, "long")}</p>
        <span className="num text-[11px] text-ui-text-muted">{formatLongDate(dayDate)}</span>
      </div>

      {dayPlannings.length === 0 ? (
        <div className="rounded-md border border-dashed border-ui-border p-4 text-[13px] text-ui-text-muted">
          {t("dashboard.calendar.noPlanningItems")}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2" aria-label={t("dashboard.calendar.dayList", { date: dateKey })}>
          {dayPlannings.map((planning) => {
            const progress = getChecklistProgress(planning.checklist_items || []);
            const stage = planningStage(planning);

            return (
              <li key={planning.id} className={`${stageCardClass(stage, { interactive: false })} p-3`} data-stage={stage}>
                <div className="mb-2 flex items-start justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-medium text-ui-text-primary">
                    {planning.idea?.name || t("dashboard.calendar.untitled")}
                  </span>
                  <StageChip stage={stage} className="shrink-0" />
                </div>

                <div className="mb-2">
                  <div className="mb-1 flex items-center justify-between text-xs text-ui-text-secondary">
                    <span>{t("dashboard.calendar.checklistProgress")}</span>
                    <span className="num font-semibold">
                      {progress.done}/{progress.total}
                    </span>
                  </div>
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-ui-border"
                    role="progressbar"
                    aria-label={t("dashboard.calendar.checklistProgress")}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress.percent}
                  >
                    {/* Green only when every item is done (user request of 2026-12-30). */}
                    <div
                      className={`h-full ${
                        progress.total > 0 && progress.done === progress.total ? "bg-status-emerald-fg" : "bg-ui-accent"
                      }`}
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                <p className="mb-1 text-[11px] font-semibold text-ui-text-muted">{t("dashboard.calendar.itemsDue")}</p>
                {planning.dayChecklistItems.length > 0 ? (
                  <ul className="mb-3 space-y-1">
                    {planning.dayChecklistItems.map((item) => (
                      <li
                        key={item.id}
                        className="rounded border border-ui-border bg-ui-surface px-2 py-1 text-xs text-ui-text-secondary"
                      >
                        <span className={item.is_done ? "text-ui-text-muted line-through" : ""}>{item.description}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-3 text-xs text-ui-text-muted">{t("dashboard.calendar.noItemsDue")}</p>
                )}

                <Button variant="ghost" size="xs" className="border border-ui-border" onClick={() => onOpenPlanning?.(planning.id)}>
                  {t("dashboard.calendar.openInPlanning")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
