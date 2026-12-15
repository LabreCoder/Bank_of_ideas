import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useList } from "../services/queries";

// Ring of the cycle in progress at the top. Clicking opens the cycle. With no cycle
// in progress, it doesn't appear. Uses the same cached cycle list as Dashboard,
// Planning and Cycles (services/queries.js): it fetches nothing on each page change
// and updates itself when a cycle changes.
function daysLeft(dueDate, t) {
  if (!dueDate) return t("layout.activeCycle.noEndDate");
  const end = new Date(`${dueDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const n = Math.round((end - today) / 86400000);
  if (n < 0) return t("layout.activeCycle.daysLate", { count: Math.abs(n) });
  if (n === 0) return t("layout.activeCycle.endsToday");
  return t("layout.activeCycle.daysLeft", { count: n });
}

// UX review (UX-46): "active" means running today. A cycle still "In Progress" (its status
// comes from the plannings) whose end date passed long ago is not shown up here; the
// Cycles page still lists it as overdue.
function coversToday(cycle) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = cycle.start_date ? new Date(`${cycle.start_date}T00:00:00`) : null;
  const end = cycle.due_date ? new Date(`${cycle.due_date}T00:00:00`) : null;
  return (!start || start <= today) && (!end || end >= today);
}

export default function ActiveCycleBadge() {
  const { t } = useTranslation();
  const [cycles] = useList("cycle");
  const cycle =
    (Array.isArray(cycles) ? cycles : []).find((c) => c.status === "In Progress" && coversToday(c)) || null;

  if (!cycle) return null;
  const pct = Math.round(cycle.progress_percentage || 0);
  const when = daysLeft(cycle.due_date, t);
  const r = 8;
  const circ = 2 * Math.PI * r;

  return (
    <Link
      to={`/cycle/${cycle.id}`}
      aria-label={t("layout.activeCycle.open", { name: cycle.name, pct, when })}
      title={`${cycle.name} · ${pct}% · ${when}`}
      className="inline-flex min-w-0 items-center gap-2 rounded-full border border-ui-border bg-ui-surface py-1 pl-1.5 pr-1.5 text-xs text-ui-text-secondary transition-colors hover:border-ui-text-muted xl:pr-3"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
        <circle cx="10" cy="10" r={r} fill="none" stroke="rgb(var(--color-ui-border))" strokeWidth="3" />
        <circle
          cx="10"
          cy="10"
          r={r}
          fill="none"
          stroke="rgb(var(--color-ui-accent))"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${(circ * pct) / 100} ${circ}`}
          transform="rotate(-90 10 10)"
        />
      </svg>
      {/* Text only on wide screens, and it shrinks before widening the top bar. It is a single line,
          cut with "…" (line-clamp); breaking at any letter (break-all) makes the
          minimum width almost zero and fills the line to the end, so the top bar can
          shorten this text to keep the tabs centered (Topbar). The full text
          stays in the title and the aria-label. */}
      <span className="hidden min-w-0 max-w-[16rem] break-all xl:line-clamp-1">
        <b className="font-medium text-ui-text-primary">{cycle.name}</b> · <span className="num">{pct}%</span> · {when}
      </span>
    </Link>
  );
}
