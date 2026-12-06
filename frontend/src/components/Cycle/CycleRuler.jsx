import { Link } from "react-router-dom";
import { StageGlyph } from "../ui";
import { stageFromPlanningStatus } from "../../utils/stage";
import { formatShortDate, toLocalDate } from "../../utils/dateFormat";
import { startOfToday } from "../../utils/cycleStatus";

// Cycle ruler: start → end, stretch already covered up to today, "Today" mark
// and a pin per bound planning on its deadline date (red if it falls outside the cycle).
export default function CycleRuler({ cycle }) {
  const start = toLocalDate(cycle.start_date);
  const end = toLocalDate(cycle.due_date);

  if (!start || !end) {
    return <p className="text-sm text-ui-text-muted">Set an end date to see the cycle ruler.</p>;
  }

  const today = startOfToday();
  const span = Math.max(end - start, 86400000);
  const pos = (date) => Math.max(0, Math.min(100, ((date - start) / span) * 100));
  const todayIn = today >= start && today <= end;
  const filled = todayIn ? pos(today) : today > end ? 100 : 0;

  const pins = (cycle.plannings ?? [])
    .filter((p) => p.due_date)
    .map((p) => {
      const due = toLocalDate(p.due_date);
      const out = due < start || due > end;
      const stage = stageFromPlanningStatus(p.status);
      const name = p.idea?.name || `Planning #${p.id}`;
      return { p, due, out, stage, name };
    });

  return (
    <div className="px-3 pb-6 pt-8">
      <div className="relative h-2 rounded-full bg-ui-border">
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent-600" style={{ width: `${filled}%` }} />
        {todayIn && (
          <span
            className="absolute -top-6 -translate-x-1/2 text-[11px] font-semibold text-ui-accent"
            style={{ left: `${pos(today)}%` }}
          >
            Today
            <span className="mx-auto mt-0.5 block h-3 w-0.5 bg-accent-600" aria-hidden="true" />
          </span>
        )}
        {pins.map(({ p, due, out, stage, name }) => (
          <Link
            key={p.id}
            to={`/planning/${p.id}`}
            title={`${name} — due ${formatShortDate(p.due_date)}${out ? " (outside the cycle)" : ""}`}
            aria-label={`${name}, due ${formatShortDate(p.due_date)}${out ? ", outside the cycle" : ""}`}
            className={`absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-ui-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 ${
              out ? "border-status-red-fg text-status-red-fg" : "border-ui-border text-ui-text-secondary"
            }`}
            style={{ left: `${pos(due)}%` }}
          >
            <StageGlyph stage={stage} className="h-3 w-3" />
          </Link>
        ))}
      </div>
      <div className="num mt-4 flex justify-between text-xs text-ui-text-muted">
        <span>{formatShortDate(cycle.start_date)}</span>
        <span>{formatShortDate(cycle.due_date)}</span>
      </div>
    </div>
  );
}
