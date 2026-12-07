import { useTranslation } from "react-i18next";
import {
  addDays,
  getPeriodLabel,
  getMonthMatrix,
  getWeekDates,
  shiftAnchorDate,
} from "../../utils/calendar";
import { Button } from "../ui";
import CalendarMonthView from "./CalendarMonthView";
import CalendarWeekView from "./CalendarWeekView";
import CalendarDayView from "./CalendarDayView";

const VIEW_TABS = ["month", "week", "day"];

const PILL_BASE =
  "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] transition-colors";

export default function CalendarGrid({
  anchorDate,
  view,
  onViewChange,
  plannings,
  dueMap,
  onAnchorDateChange,
  onDayClick,
  onOpenPlanning,
}) {
  const { t } = useTranslation();
  const monthWeeks = getMonthMatrix(anchorDate.getFullYear(), anchorDate.getMonth());
  const weekDates = getWeekDates(anchorDate);
  const dayDate = addDays(anchorDate, 0);

  const goPrev = () => onAnchorDateChange(shiftAnchorDate(anchorDate, view, -1));
  const goNext = () => onAnchorDateChange(shiftAnchorDate(anchorDate, view, 1));
  const goToToday = () => onAnchorDateChange(new Date());

  const periodLabel = getPeriodLabel(anchorDate, view);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div role="group" aria-label={t("dashboard.calendar.viewGroup")} className="flex items-center gap-1.5">
          {VIEW_TABS.map((tab) => {
            const on = tab === view;
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={on}
                onClick={() => onViewChange(tab)}
                className={`${PILL_BASE} ${
                  on
                    ? "border-ui-text-primary font-medium text-ui-text-primary"
                    : "border-ui-border text-ui-text-secondary hover:text-ui-text-primary"
                }`}
              >
                {t(`dashboard.calendar.views.${tab}`)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={goPrev} aria-label={t("dashboard.calendar.previous")} title={t("dashboard.calendar.previous")}>
            <span aria-hidden="true">‹</span>
          </Button>
          <Button variant="ghost" size="xs" className="border border-ui-border" onClick={goToToday}>
            {t("dashboard.calendar.today")}
          </Button>
          <Button variant="ghost" size="xs" onClick={goNext} aria-label={t("dashboard.calendar.next")} title={t("dashboard.calendar.next")}>
            <span aria-hidden="true">›</span>
          </Button>
        </div>
      </div>

      <h3 className="mb-3 text-[15px] font-semibold capitalize text-ui-text-primary" aria-live="polite">
        {periodLabel}
      </h3>

      {view === "month" && (
        <CalendarMonthView weeks={monthWeeks} anchorDate={anchorDate} dueMap={dueMap} onDayClick={onDayClick} />
      )}
      {view === "week" && (
        <CalendarWeekView weekDates={weekDates} plannings={plannings} onDayClick={onDayClick} />
      )}
      {view === "day" && (
        <CalendarDayView dayDate={dayDate} plannings={plannings} onOpenPlanning={onOpenPlanning} />
      )}
    </div>
  );
}
