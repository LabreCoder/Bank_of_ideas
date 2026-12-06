import { getCategoryColor } from "../../utils/categoryColors";
import { formatFullDate, formatShortDate } from "../../utils/dateFormat";
import { StageChip } from "../ui";

const MAX_ROWS = 6;
const MAX_DOTS = 3;
const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];

// "Next deliveries": strip of the next 7 days + list of planning deadlines
// in Shaping / In progress. Overdue ones are marked in text ("3d late").
export default function NextDaysCard({ days, deliveries, ideaById, colorMap, onDayClick, onOpenPlanning }) {
  const visible = deliveries.slice(0, MAX_ROWS);
  const hidden = deliveries.length - visible.length;

  return (
    <section className="panel" aria-labelledby="deliveries-title" data-tour="deliveries">
      <h3 id="deliveries-title" className="panel-title">
        Next deliveries <small>next 7 days and anything late</small>
      </h3>

      <div className="grid grid-cols-7 gap-1.5 p-4 pb-2">
        {days.map((day) => {
          const hasPlannings = day.plannings.length > 0;
          return (
            <button
              key={day.key}
              type="button"
              disabled={!hasPlannings}
              aria-label={`${formatFullDate(day.date)}, ${day.plannings.length} planning(s) due`}
              onClick={() => onDayClick(day.key, day.plannings)}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-md py-2 transition-colors ${
                day.isToday
                  ? "bg-accent-600 text-white"
                  : "bg-ui-surface-2 text-ui-text-primary enabled:hover:bg-ui-border/40"
              } ${hasPlannings ? "" : "cursor-default"}`}
            >
              <span className={`text-[10px] ${day.isToday ? "text-white/80" : "text-ui-text-muted"}`}>
                {WEEKDAY_INITIALS[day.date.getDay()]}
              </span>
              <span className="num text-base">{day.date.getDate()}</span>
              <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                {day.plannings.slice(0, MAX_DOTS).map((planning) => (
                  <span
                    key={planning.id}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: getCategoryColor(colorMap, ideaById.get(planning.idea.id)?.category?.id),
                    }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="px-4 pb-4 pt-2 text-sm text-ui-text-muted">No deliveries with a due date yet.</p>
      ) : (
        <ul className="px-4 pb-2">
          {visible.map(({ planning, stage, daysLate }) => {
            const categoryName = ideaById.get(planning.idea.id)?.category?.name;
            return (
              <li key={planning.id} className="border-t border-ui-border first:border-t-0">
                <button
                  type="button"
                  onClick={() => onOpenPlanning(planning.id)}
                  className="grid w-full grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 py-2 text-left transition-colors hover:bg-ui-surface-2/60 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto]"
                >
                  <span className="num text-xs text-ui-text-muted">{formatShortDate(planning.due_date)}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ui-text-primary">{planning.idea.name}</span>
                    {categoryName && <span className="block truncate text-xs text-ui-text-muted">{categoryName}</span>}
                  </span>
                  <span className="col-start-2 flex flex-wrap items-center gap-x-2 sm:col-start-3">
                    {daysLate > 0 && (
                      <span className="num text-xs font-medium text-status-rose-fg">{daysLate}d late</span>
                    )}
                    <StageChip stage={stage} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hidden > 0 && <p className="num px-4 pb-3 text-xs text-ui-text-muted">+{hidden} more in Planning</p>}
    </section>
  );
}
