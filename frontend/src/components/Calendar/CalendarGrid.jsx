import { useState } from "react";
import { useTranslation } from "react-i18next";
import PlanningChip, { PLANNING_DRAG_TYPE } from "./PlanningChip";
import { TERMINAL_PLANNING_STATUSES } from "../../utils/planningStatus";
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
  // UX review Phase 3: drag a planning to another day (month view) or from the "No date" tray.
  onMovePlanning,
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
        <div className={onMovePlanning ? "md:grid md:grid-cols-[minmax(0,1fr)_13rem] md:gap-4" : ""}>
          <CalendarMonthView
            weeks={monthWeeks}
            anchorDate={anchorDate}
            dueMap={dueMap}
            onDayClick={onDayClick}
            onMovePlanning={onMovePlanning}
          />
          {onMovePlanning && <NoDateTray plannings={plannings} onOpenPlanning={onOpenPlanning} onMovePlanning={onMovePlanning} />}
        </div>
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

// "No date" tray (UX review Phase 3, CoSchedule's "Unscheduled Bin"): open plannings without a
// due date, to drag onto a day of the month. Dropping a chip from a day back here clears its date.
// Desktop only (drag and drop is not a touch gesture); the date field in the planning panel is
// the way that works everywhere, keyboard included.
function NoDateTray({ plannings, onOpenPlanning, onMovePlanning }) {
  const { t } = useTranslation();
  const [over, setOver] = useState(false);
  const undated = (plannings ?? []).filter((p) => !p.due_date && !TERMINAL_PLANNING_STATUSES.has(p.status));
  return (
    <aside
      aria-labelledby="no-date-tray-title"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(PLANNING_DRAG_TYPE)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
      }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(PLANNING_DRAG_TYPE);
        setOver(false);
        if (!id) return;
        e.preventDefault();
        onMovePlanning(Number(id), null);
      }}
      className={`hidden rounded-md border border-dashed p-2.5 md:block ${over ? "border-accent-500 bg-ui-accent-soft" : "border-ui-border"}`}
    >
      <h4 id="no-date-tray-title" className="text-[13px] font-semibold text-ui-text-primary">
        {t("dashboard.calendar.noDate.title")}
      </h4>
      <p className="mb-2 text-[11px] text-ui-text-muted">{t("dashboard.calendar.noDate.hint")}</p>
      {undated.length === 0 ? (
        <p className="text-xs text-ui-text-muted">{t("dashboard.calendar.noDate.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {undated.map((p) => (
            <li key={p.id}>
              {/* Draggable, and opens the planning on click / Enter (it can't be a <button>: dragging
                  from inside one fails in some browsers). */}
              <PlanningChip
                planning={p}
                draggable
                role="button"
                tabIndex={0}
                onClick={() => onOpenPlanning?.(p.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenPlanning?.(p.id);
                  }
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
