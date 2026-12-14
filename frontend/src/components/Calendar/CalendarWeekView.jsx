import { useTranslation } from "react-i18next";
import { isToday, localDateToKey, weekdayLabels } from "../../utils/calendar";
import { formatLongDate } from "../../utils/dateFormat";
import { getChecklistProgress, getDayPlanningEntries } from "./calendarViewUtils";
import PlanningChip from "./PlanningChip";

export default function CalendarWeekView({ weekDates, plannings, onDayClick }) {
  const { t } = useTranslation();
  const labels = weekdayLabels();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7" role="group" aria-label={t("dashboard.calendar.weekGroup")}>
      {weekDates.map((date) => {
        const key = localDateToKey(date);
        const dayPlannings = getDayPlanningEntries(plannings, key);
        const today = isToday(date);
        const past = date < todayStart;

        const totals = dayPlannings.reduce(
          (acc, planning) => {
            const progress = getChecklistProgress(planning.checklist_items || []);
            return { total: acc.total + progress.total, done: acc.done + progress.done };
          },
          { total: 0, done: 0 }
        );

        return (
          <button
            key={key}
            type="button"
            onClick={() => onDayClick(key, dayPlannings)}
            disabled={dayPlannings.length === 0}
            aria-label={t("dashboard.calendar.weekDay", {
              date: formatLongDate(date),
              count: dayPlannings.length,
              done: totals.done,
              total: totals.total,
            })}
            aria-current={today ? "date" : undefined}
            className={`flex min-h-24 w-full min-w-0 flex-col gap-2 rounded-md border bg-ui-surface p-2 text-left transition-colors hover:bg-ui-surface-2
              ${today ? "border-ui-accent ring-1 ring-ui-accent" : "border-ui-border"}
              ${past ? "opacity-70" : ""}`}
          >
            <span className="flex items-baseline justify-between">
              <span className={`text-[13px] font-semibold ${today ? "text-ui-accent" : "text-ui-text-secondary"}`}>
                {labels[date.getDay()]}
              </span>
              <span className="num text-[11px] text-ui-text-muted">{date.getDate()}</span>
            </span>

            <span className="num text-[11px] text-ui-text-muted">
              {t("dashboard.calendar.weekDaySummary", { count: dayPlannings.length, done: totals.done, total: totals.total })}
            </span>

            {dayPlannings.length > 0 && (
              <span className="flex min-w-0 flex-col gap-1 border-t border-ui-border pt-2">
                {dayPlannings.slice(0, 3).map((planning) => (
                  <span key={planning.id} className="flex min-w-0 flex-col gap-0.5">
                    <PlanningChip planning={planning} />
                    {planning.dayChecklistItems.slice(0, 2).map((item) => (
                      <span
                        key={item.id}
                        className={`truncate pl-1 text-[11px] ${item.is_done ? "text-ui-text-muted line-through" : "text-ui-text-secondary"}`}
                      >
                        {item.description}
                      </span>
                    ))}
                  </span>
                ))}
                {dayPlannings.length > 3 && (
                  <span className="num text-[11px] text-ui-text-muted">{t("dashboard.calendar.more", { extra: dayPlannings.length - 3 })}</span>
                )}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
