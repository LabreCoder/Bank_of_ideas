import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { StageGlyph } from "../ui";
import { stageFromPlanningStatus } from "../../utils/stage";
import { formatShortDate, toLocalDate } from "../../utils/dateFormat";
import { startOfToday } from "../../utils/cycleStatus";

// Cycle ruler: start → end, stretch already covered up to today, "Today" mark
// and a pin per bound planning on its deadline date (red if it falls outside the cycle).
export default function CycleRuler({ cycle }) {
  const { t } = useTranslation();
  const start = toLocalDate(cycle.start_date);
  const end = toLocalDate(cycle.due_date);

  if (!start || !end) {
    return <p className="text-sm text-ui-text-muted">{t("cycles.ruler.needsEnd")}</p>;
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
      const name = p.idea?.name || t("cycles.planningFallback", { id: p.id });
      // Where the pin lands: its day, or the end it is clamped to when outside the cycle.
      const spot = due < start ? "before" : due > end ? "after" : p.due_date;
      return { p, due, out, stage, name, spot };
    });
  const groups = Object.values(
    pins.reduce((acc, pin) => {
      (acc[pin.spot] ||= []).push(pin);
      return acc;
    }, {})
  );

  return (
    <div className="px-3 pb-6 pt-8">
      <div className="relative h-2 rounded-full bg-ui-border">
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent-600" style={{ width: `${filled}%` }} />
        {todayIn && (
          <span
            className="absolute -top-6 -translate-x-1/2 text-[11px] font-semibold text-ui-accent"
            style={{ left: `${pos(today)}%` }}
          >
            {t("cycles.ruler.today")}
            <span className="mx-auto mt-0.5 block h-3 w-0.5 bg-accent-600" aria-hidden="true" />
          </span>
        )}
        {/* UX review (UX-37): pins on the same spot (same day, or clamped to an end because they fall
            outside the cycle) used to sit on top of each other, so only the last one could be seen or
            clicked. They are grouped: one pin with the count, which opens the cycle's plannings. */}
        {groups.filter((g) => g.length > 1).map((group) => {
          const first = group[0];
          const names = group.map((g) => g.name).join(", ");
          const out = group.some((g) => g.out);
          return (
            <Link
              key={`group-${first.spot}`}
              to={`/planning?cycle=${cycle.id}`}
              title={t("cycles.ruler.groupTitle", { count: group.length, names })}
              aria-label={t("cycles.ruler.groupTitle", { count: group.length, names })}
              className={`absolute top-1/2 flex h-6 min-w-[1.5rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-ui-surface px-1 text-[11px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 ${
                out ? "border-status-red-fg text-status-red-fg" : "border-ui-text-secondary text-ui-text-primary"
              }`}
              style={{ left: `${pos(first.due)}%` }}
            >
              <span className="num">{group.length}</span>
            </Link>
          );
        })}
        {groups.filter((g) => g.length === 1).map(([{ p, due, out, stage, name }]) => (
          <Link
            key={p.id}
            to={`/planning/${p.id}`}
            title={t(out ? "cycles.ruler.pinTitleOutside" : "cycles.ruler.pinTitle", { name, date: formatShortDate(p.due_date) })}
            aria-label={t(out ? "cycles.ruler.pinLabelOutside" : "cycles.ruler.pinLabel", { name, date: formatShortDate(p.due_date) })}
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
