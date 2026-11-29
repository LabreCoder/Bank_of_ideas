import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { cycleApi } from "../services/cycle";

// Anel do ciclo em andamento no topo. Clicar abre o ciclo. Sem ciclo em
// andamento, não aparece. Recarrega ao trocar de página (barato: uma chamada).
function daysLeft(dueDate) {
  if (!dueDate) return "no end date";
  const end = new Date(`${dueDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const n = Math.round((end - today) / 86400000);
  if (n < 0) return `${Math.abs(n)} days late`;
  if (n === 0) return "ends today";
  return `${n} day${n === 1 ? "" : "s"} left`;
}

export default function ActiveCycleBadge() {
  const [cycle, setCycle] = useState(null);
  const location = useLocation();

  useEffect(() => {
    let alive = true;
    cycleApi
      .list()
      .then((list) => {
        if (!alive) return;
        setCycle((Array.isArray(list) ? list : []).find((c) => c.status === "In Progress") || null);
      })
      .catch(() => alive && setCycle(null));
    return () => {
      alive = false;
    };
  }, [location.pathname]);

  if (!cycle) return null;
  const pct = Math.round(cycle.progress_percentage || 0);
  const when = daysLeft(cycle.due_date);
  const r = 8;
  const circ = 2 * Math.PI * r;

  return (
    <Link
      to={`/cycle/${cycle.id}`}
      aria-label={`Open active cycle ${cycle.name}: ${pct}% done, ${when}`}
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
      {/* Texto só em telas largas, e encolhe (truncate) antes de alargar o topo. */}
      <span className="hidden min-w-0 max-w-[16rem] truncate xl:inline">
        <b className="font-medium text-ui-text-primary">{cycle.name}</b> · <span className="num">{pct}%</span> · {when}
      </span>
    </Link>
  );
}
