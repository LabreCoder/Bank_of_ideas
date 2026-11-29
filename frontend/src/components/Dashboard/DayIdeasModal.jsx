import { useId } from "react";
import DetailModal from "../Default/DetailModal";
import { formatLongDate } from "../../utils/dateFormat";
import { stageFromPlanningStatus } from "../../utils/stage";
import { Button, StageChip, stageCardClass } from "../ui";

const formatDateLabel = formatLongDate;

function checklistSummary(checklistItems = []) {
  const total = checklistItems.length;
  const done = checklistItems.filter((item) => item.is_done).length;
  return { total, done };
}

function progressPercent(done, total) {
  if (!total) return 0;
  return Math.round((done / total) * 100);
}

function checklistItemsForDate(checklistItems = [], dateKey) {
  return checklistItems.filter((item) => item.due_date === dateKey);
}

// Um único cartão cobre as três visões (month/week/day); `variant` decide
// quais linhas de detalhe aparecem, como antes.
function PlanningCard({ planning, dateKey, variant, onOpenPlanning }) {
  const allItems = planning.checklist_items || [];
  const dueItems = checklistItemsForDate(allItems, dateKey);
  const { total, done } = checklistSummary(allItems);
  const pct = progressPercent(done, total);
  const stage = stageFromPlanningStatus(planning.status);

  return (
    <li className={`${stageCardClass(stage, { interactive: false })} min-w-0 p-3`} data-stage={stage}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <span className={`min-w-0 text-sm font-medium text-ui-text-primary ${variant === "day" ? "truncate" : ""}`}>
          {planning.idea?.name || "Untitled"}
        </span>
        <StageChip stage={stage} status={planning.status} className="shrink-0" />
      </div>

      {variant === "month" && (
        <div className="mb-3 text-[13px] text-ui-text-secondary">
          <p>
            Checklist progress: <span className="num font-semibold">{done}/{total}</span>
          </p>
          <p className="mt-0.5">
            Due date: <span className="num">{formatDateLabel(dateKey)}</span>
          </p>
        </div>
      )}

      {variant === "week" && (
        <div className="mb-2 text-[13px] text-ui-text-secondary">
          <p>
            Full checklist progress: <span className="num font-semibold">{done}/{total}</span>
          </p>
          <p className="mt-0.5">
            Items due on this day: <span className="num font-semibold">{dueItems.length}</span>
          </p>
        </div>
      )}

      {variant === "day" && (
        <div className="mb-2">
          <div className="mb-1 flex items-center justify-between text-[13px] text-ui-text-secondary">
            <span>Checklist progress</span>
            <span className="num font-semibold">{done}/{total}</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-ui-border"
            role="progressbar"
            aria-label="Checklist progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div className="h-full bg-ui-accent" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {variant !== "month" && (
        <>
          {variant === "day" && (
            <p className="mb-1 text-[11px] font-semibold text-ui-text-muted">Items due on this day</p>
          )}
          {dueItems.length > 0 ? (
            <ul className="mb-3 space-y-1">
              {dueItems.map((item) => (
                <li key={item.id} className="rounded border border-ui-border bg-ui-surface px-2 py-1 text-xs text-ui-text-secondary">
                  <span className={item.is_done ? "text-ui-text-muted line-through" : ""}>{item.description}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-3 text-xs text-ui-text-muted">No checklist items due on this day.</p>
          )}
        </>
      )}

      <Button variant="ghost" size="xs" className="border border-ui-border" onClick={() => onOpenPlanning?.(planning.id)}>
        Open in Planning
      </Button>
    </li>
  );
}

export default function DayIdeasModal({ dateKey, plannings, view, onOpenPlanning, onClose }) {
  const titleId = useId();
  const viewTitle =
    view === "day" ? "Day details" : view === "week" ? "Week day details" : "Month day details";

  const weekPlannings = plannings
    .map((planning) => ({
      ...planning,
      dayChecklistItems: checklistItemsForDate(planning.checklist_items, dateKey),
    }))
    .filter((planning) => planning.dayChecklistItems.length > 0)
    .sort((a, b) => b.dayChecklistItems.length - a.dayChecklistItems.length);

  const dayPlannings = [...weekPlannings];
  const monthPlannings = plannings;

  const renderByView = () => {
    if (view === "week") {
      if (!weekPlannings.length) {
        return <p className="text-[13px] text-ui-text-muted">No planning has checklist items due on this day.</p>;
      }

      return (
        <ul className="flex flex-col gap-3">
          {weekPlannings.map((planning) => (
            <PlanningCard variant="week"
              key={planning.id}
              planning={planning}
              dateKey={dateKey}
              onOpenPlanning={onOpenPlanning}
            />
          ))}
        </ul>
      );
    }

    if (view === "day") {
      if (!dayPlannings.length) {
        return <p className="text-[13px] text-ui-text-muted">No planning has checklist items due on this day.</p>;
      }

      return (
        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {dayPlannings.map((planning) => (
            <PlanningCard variant="day"
              key={planning.id}
              planning={planning}
              dateKey={dateKey}
              onOpenPlanning={onOpenPlanning}
            />
          ))}
        </ul>
      );
    }

    if (!monthPlannings.length) {
      return <p className="text-[13px] text-ui-text-muted">No plannings for this day.</p>;
    }

    return (
      <ul className="flex flex-col gap-3">
        {monthPlannings.map((planning) => (
          <PlanningCard variant="month"
            key={planning.id}
            planning={planning}
            dateKey={dateKey}
            onOpenPlanning={onOpenPlanning}
          />
        ))}
      </ul>
    );
  };

  return (
    <DetailModal onClose={onClose} size="xl" labelledBy={titleId}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ui-text-muted mb-0.5">{viewTitle}</p>
            <h3 id={titleId} className="text-[15px] font-semibold capitalize">{formatDateLabel(dateKey)}</h3>
          </div>
          <Button variant="ghost" size="xs" className="border border-ui-border" onClick={onClose}>
            Close
          </Button>
        </div>

        {renderByView()}
    </DetailModal>
  );
}