import { useTranslation } from "react-i18next";
import { isSameMonth, isToday, localDateToKey, weekdayInitials, weekdayLabels } from "../../utils/calendar";
import { formatLongDate } from "../../utils/dateFormat";
import { StageGlyph } from "../ui";
import PlanningChip, { planningStage } from "./PlanningChip";

const MAX_CHIPS = 2;

export default function CalendarMonthView({ weeks, anchorDate, dueMap, onDayClick }) {
  const { t } = useTranslation();
  const initials = weekdayInitials();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return (
    <div role="group" aria-label={t("dashboard.calendar.monthGroup")}>
      <div className="grid grid-cols-7 border-b border-ui-border" aria-hidden="true">
        {weekdayLabels().map((label, i) => (
          <div key={label} className="py-1 text-center text-[11px] font-medium text-ui-text-muted">
            <span className="md:hidden">{initials[i]}</span>
            <span className="hidden md:inline">{label}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 border-l border-ui-border">
        {weeks.flat().map((date) => {
          const key = localDateToKey(date);
          const dayPlannings = dueMap.get(key) || [];
          const count = dayPlannings.length;
          const inCurrentMonth = isSameMonth(date, anchorDate.getFullYear(), anchorDate.getMonth());
          const today = isToday(date);
          const past = date < todayStart;

          return (
            <button
              key={key}
              type="button"
              onClick={() => count > 0 && onDayClick(key, dayPlannings)}
              disabled={count === 0}
              aria-label={t("dashboard.calendar.monthDay", { date: formatLongDate(date), count })}
              aria-current={today ? "date" : undefined}
              className={`relative flex h-12 min-w-0 flex-col items-stretch gap-0.5 overflow-hidden border-b border-r border-ui-border p-1 text-left transition-colors md:h-24 md:p-1.5
                ${today ? "ring-2 ring-inset ring-ui-accent" : ""}
                ${inCurrentMonth ? "" : "bg-ui-surface-2/60"}
                ${past || !inCurrentMonth ? "opacity-60" : ""}
                ${count > 0 ? "cursor-pointer hover:bg-ui-surface-2" : "cursor-default"}`}
            >
              <span
                className={`num text-[11px] ${today ? "font-semibold text-ui-accent" : inCurrentMonth ? "text-ui-text-secondary" : "text-ui-text-muted"}`}
              >
                {date.getDate()}
              </span>

              {count > 0 && (
                <>
                  {/* Small screens: only glyphs per stage, to fit in 320px */}
                  <span className="flex items-center gap-0.5 text-ui-text-secondary md:hidden" aria-hidden="true">
                    {dayPlannings.slice(0, 2).map((planning) => (
                      <StageGlyph key={planning.id} stage={planningStage(planning)} className="h-2.5 w-2.5" />
                    ))}
                    {count > 2 && <span className="num text-[10px]">+{count - 2}</span>}
                  </span>

                  {/* md+: chips with the stage glyph + name */}
                  <span className="hidden min-w-0 flex-col gap-0.5 md:flex" aria-hidden="true">
                    {dayPlannings.slice(0, MAX_CHIPS).map((planning) => (
                      <PlanningChip key={planning.id} planning={planning} />
                    ))}
                    {count > MAX_CHIPS && (
                      <span className="num text-[10px] text-ui-text-muted">{t("dashboard.calendar.more", { extra: count - MAX_CHIPS })}</span>
                    )}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
