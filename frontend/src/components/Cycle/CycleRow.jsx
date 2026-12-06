import { Link } from "react-router-dom";
import CycleProgressRing from "./CycleProgressRing";
import { cycleOwnerLabel, hiddenPlanningsLabel } from "./cycleOwner";
import { Badge, StageGlyph } from "../ui";
import { stageFromPlanningStatus } from "../../utils/stage";
import {
  CYCLE_OVERDUE_LABEL,
  CYCLE_OVERDUE_STYLE,
  CYCLE_STATUS_STYLES,
  STATUS_FALLBACK_STYLE,
  cyclePeriodLabel,
  cycleTimeLabel,
} from "../../utils/cycleStatus";

const MAX_TILES = 12;

// One cycle = one clickable row that opens /cycle/<id>.
// showOwner: shows the owner (admin sees it on all; someone else's cycles always show it).
// `data-tour` (optional): target of the tours (the list passes it only on the first row).
export default function CycleRow({ cycle, showOwner = false, "data-tour": dataTour }) {
  const statusClass = CYCLE_STATUS_STYLES[cycle.status] || STATUS_FALLBACK_STYLE;
  const plannings = cycle.plannings ?? [];
  const count = plannings.length;
  const hidden = cycle.hidden_plannings || 0;
  const pct = Math.round(cycle.progress_percentage || 0);
  const ownerLabel = showOwner || cycle.can_edit === false ? cycleOwnerLabel(cycle) : null;

  return (
    <Link
      to={`/cycle/${cycle.id}`}
      data-tour={dataTour}
      aria-label={`Open cycle ${cycle.name}, ${cycle.status}${cycle.is_overdue ? ", overdue" : ""}, ${pct}% done${
        ownerLabel ? `, ${ownerLabel}` : ""
      }${cycle.can_edit === false ? ", read-only" : ""}`}
      className="panel stage-card-interactive flex flex-wrap items-center gap-x-4 gap-y-3 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
    >
      <CycleProgressRing percentage={cycle.progress_percentage} />

      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 break-words font-semibold text-ui-text-primary">{cycle.name}</span>
          <Badge toneClass={statusClass}>{cycle.status}</Badge>
          {cycle.is_overdue && (
            <Badge toneClass={CYCLE_OVERDUE_STYLE} title="The end date has passed and the cycle is not finished">
              {CYCLE_OVERDUE_LABEL}
            </Badge>
          )}
        </div>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ui-text-muted">
          <span className="num">{cyclePeriodLabel(cycle)}</span>
          <span>{cycleTimeLabel(cycle)}</span>
          <span>
            {count} {count === 1 ? "planning" : "plannings"}
          </span>
          {hidden > 0 && <span>{hiddenPlanningsLabel(hidden)}</span>}
          {ownerLabel && <span className="break-words">{ownerLabel}</span>}
        </p>
      </div>

      {count > 0 && (
        <span className="flex max-w-full flex-wrap items-center gap-1" aria-hidden="true">
          {plannings.slice(0, MAX_TILES).map((p) => {
            const stage = stageFromPlanningStatus(p.status);
            return (
              <span
                key={p.id}
                className="stage-card flex h-5 w-5 items-center justify-center rounded text-ui-text-secondary"
                data-stage={stage}
                title={p.idea?.name || `Planning #${p.id}`}
              >
                <StageGlyph stage={stage} className="h-3 w-3" />
              </span>
            );
          })}
          {count > MAX_TILES && <span className="text-xs text-ui-text-muted">+{count - MAX_TILES}</span>}
        </span>
      )}
    </Link>
  );
}
