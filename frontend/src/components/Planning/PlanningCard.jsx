import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatMediumDate } from "../../utils/dateFormat";
import { stageFromPlanningStatus } from "../../utils/stage";
import { InactiveTag, StageChip, StageMeter, stageCardClass } from "../ui";
import { checklistProgress, isPlanningLate, nextUndoneItem } from "./planningHelpers";

// List card: border/fill show the maturity stage.
// `data-tour` (optional): target of the tours (the list passes it only on the first card).
export default function PlanningCard({ planning, "data-tour": dataTour }) {
  const { t } = useTranslation();
  const items = planning.checklist_items || [];
  const stage = stageFromPlanningStatus(planning.status);
  const inactive = planning.idea?.is_active === false;
  const { done, total } = checklistProgress(items);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const next = nextUndoneItem(items);
  const late = isPlanningLate(planning);

  return (
    <Link
      to={`/planning/${planning.id}`}
      data-tour={dataTour}
      data-stage={stage}
      className={`${stageCardClass(stage, { inactive })} flex flex-col gap-3 p-4 text-left`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* UX review D-2: only the stage on cards; the planning status lives on the planning page. */}
        <StageChip stage={stage} />
        <StageMeter stage={stage} />
      </div>

      <h3 className="min-w-0 font-medium leading-snug text-ui-text-primary [overflow-wrap:anywhere]">
        {planning.idea.name}
        {inactive && <InactiveTag className="ml-2 align-middle" />}
      </h3>

      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-ui-text-muted">{t("planning.fields.start")}</dt>
          <dd className="num text-ui-text-secondary">
            {planning.start_date ? formatMediumDate(planning.start_date) : t("planning.card.notSet")}
          </dd>
        </div>
        <div>
          <dt className="text-ui-text-muted">{t("planning.fields.due")}</dt>
          <dd className={`num ${late ? "font-medium text-status-red-fg" : "text-ui-text-secondary"}`}>
            {planning.due_date ? formatMediumDate(planning.due_date) : t("planning.card.notSet")}
            {late && ` ${t("planning.card.late")}`}
          </dd>
        </div>
      </dl>

      <div>
        <div className="mb-1 flex justify-between text-xs text-ui-text-muted">
          <span>{t("planning.card.checklist")}</span>
          <span className="num">{total > 0 ? `${done}/${total}` : t("planning.card.noItems")}</span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-ui-surface-2"
          role="progressbar"
          aria-label={t("planning.card.progress")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          {/* Green ("done", as the Shipped stage) only when every item is done (user request of 2026-12-30). */}
          <div
            className={`h-full ${total > 0 && done === total ? "bg-status-emerald-fg" : "bg-accent-600"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {next && (
          <p className="mt-2 text-xs text-ui-text-secondary [overflow-wrap:anywhere]">
            <span className="text-ui-text-muted">{t("planning.card.next")}</span> {next.description}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap justify-between gap-x-3 gap-y-1 border-t border-ui-border pt-3 text-xs text-ui-text-muted">
        <span>{planning.idea.category?.name || t("planning.noCategory")}</span>
        <span>{planning.idea.owner?.name || t("planning.noOwner")}</span>
      </div>
    </Link>
  );
}
