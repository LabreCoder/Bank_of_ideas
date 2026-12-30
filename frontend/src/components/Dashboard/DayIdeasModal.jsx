import { useId } from "react";
import { Trans, useTranslation } from "react-i18next";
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

// A single card covers the three views (month/week/day); `variant` decides
// which detail rows appear, as before.
function PlanningCard({ planning, dateKey, variant, onOpenPlanning }) {
  const { t } = useTranslation();
  const allItems = planning.checklist_items || [];
  const dueItems = checklistItemsForDate(allItems, dateKey);
  const { total, done } = checklistSummary(allItems);
  const pct = progressPercent(done, total);
  const stage = stageFromPlanningStatus(planning.status);

  return (
    <li className={`${stageCardClass(stage, { interactive: false })} min-w-0 p-3`} data-stage={stage}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <span className={`min-w-0 text-sm font-medium text-ui-text-primary ${variant === "day" ? "truncate" : ""}`}>
          {planning.idea?.name || t("dashboard.calendar.untitled")}
        </span>
        <StageChip stage={stage} className="shrink-0" />
      </div>

      {variant === "month" && (
        <div className="mb-3 text-[13px] text-ui-text-secondary">
          <p>
            <Trans
              i18nKey="dashboard.dayModal.checklistProgress"
              values={{ done, total }}
              components={{ num: <span className="num font-semibold" /> }}
            />
          </p>
          <p className="mt-0.5">
            <Trans
              i18nKey="dashboard.dayModal.dueDate"
              values={{ date: formatDateLabel(dateKey) }}
              components={{ num: <span className="num" /> }}
            />
          </p>
        </div>
      )}

      {variant === "week" && (
        <div className="mb-2 text-[13px] text-ui-text-secondary">
          <p>
            <Trans
              i18nKey="dashboard.dayModal.fullChecklistProgress"
              values={{ done, total }}
              components={{ num: <span className="num font-semibold" /> }}
            />
          </p>
          <p className="mt-0.5">
            <Trans
              i18nKey="dashboard.dayModal.itemsDue"
              values={{ due: dueItems.length }}
              components={{ num: <span className="num font-semibold" /> }}
            />
          </p>
        </div>
      )}

      {variant === "day" && (
        <div className="mb-2">
          <div className="mb-1 flex items-center justify-between text-[13px] text-ui-text-secondary">
            <span>{t("dashboard.calendar.checklistProgress")}</span>
            <span className="num font-semibold">{done}/{total}</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-ui-border"
            role="progressbar"
            aria-label={t("dashboard.calendar.checklistProgress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            {/* Green only when every item is done (user request of 2026-12-30). */}
            <div
              className={`h-full ${total > 0 && done === total ? "bg-status-emerald-fg" : "bg-ui-accent"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {variant !== "month" && (
        <>
          {variant === "day" && (
            <p className="mb-1 text-[11px] font-semibold text-ui-text-muted">{t("dashboard.calendar.itemsDue")}</p>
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
            <p className="mb-3 text-xs text-ui-text-muted">{t("dashboard.calendar.noItemsDue")}</p>
          )}
        </>
      )}

      <Button variant="ghost" size="xs" className="border border-ui-border" onClick={() => onOpenPlanning?.(planning.id)}>
        {t("dashboard.calendar.openInPlanning")}
      </Button>
    </li>
  );
}

export default function DayIdeasModal({ dateKey, plannings, view, onOpenPlanning, onClose }) {
  const { t } = useTranslation();
  const titleId = useId();
  // UX review (UX-34): one label, whatever the calendar view.
  const viewTitle = t("dashboard.dayModal.dayDetails");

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
        return <p className="text-[13px] text-ui-text-muted">{t("dashboard.calendar.noPlanningItems")}</p>;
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
        return <p className="text-[13px] text-ui-text-muted">{t("dashboard.calendar.noPlanningItems")}</p>;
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
      return <p className="text-[13px] text-ui-text-muted">{t("dashboard.dayModal.noPlannings")}</p>;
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
          {/* UX review (UX-30): every dialog and panel closes with the same top-right "Close"
              (secondary, small), as the idea drawer and the planning panel. */}
          <Button variant="secondary" size="sm" className="shrink-0" onClick={onClose}>
            {t("common.actions.close")}
          </Button>
        </div>

        {renderByView()}
    </DetailModal>
  );
}