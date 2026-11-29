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

const VIEW_TABS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
];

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
        <div role="group" aria-label="Calendar view" className="flex items-center gap-1.5">
          {VIEW_TABS.map((tab) => {
            const on = tab.value === view;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={on}
                onClick={() => onViewChange(tab.value)}
                className={`${PILL_BASE} ${
                  on
                    ? "border-ui-text-primary font-medium text-ui-text-primary"
                    : "border-ui-border text-ui-text-secondary hover:text-ui-text-primary"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={goPrev} aria-label="Previous period" title="Previous period">
            <span aria-hidden="true">‹</span>
          </Button>
          <Button variant="ghost" size="xs" className="border border-ui-border" onClick={goToToday}>
            Today
          </Button>
          <Button variant="ghost" size="xs" onClick={goNext} aria-label="Next period" title="Next period">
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
