import { useTranslation } from "react-i18next";
import { StageGlyph } from "../ui";
import { stageFromPlanningStatus } from "../../utils/stage";

// Chip classes per stage (Stage 2): dashed = Shaping, accent color = In progress,
// "done" green = Shipped (as the stage cards, user choice of 2026-12-30), faded + struck
// through = Archived. The glyph reinforces the stage without relying on color alone.
const CHIP_BASE = "flex min-w-0 items-center gap-1 rounded border px-1 py-0.5 text-[11px] leading-4";
const CHIP_BY_STAGE = {
  draft: "border-dashed border-ui-text-muted/60 text-ui-text-muted",
  shaping: "border-dashed border-ui-text-muted text-ui-text-secondary",
  progress: "border-ui-accent bg-ui-accent-soft text-ui-accent",
  shipped: "border-status-emerald-fg bg-status-emerald-bg font-semibold text-status-emerald-fg",
  archived: "border-ui-border text-ui-text-muted opacity-60 line-through",
};

export function planningStage(planning) {
  return stageFromPlanningStatus(planning.status);
}

// MIME type of a planning being dragged on the calendar (UX review Phase 3).
export const PLANNING_DRAG_TYPE = "application/x-boi-planning";

// Compact chip. Inside a calendar day it is not a control (the day's button is); with
// `draggable` it can be dragged to another day (the planning's id travels as PLANNING_DRAG_TYPE).
export default function PlanningChip({ planning, className = "", draggable = false, ...rest }) {
  const { t } = useTranslation();
  const stage = planningStage(planning);
  const name = planning.idea?.name || t("dashboard.calendar.untitled");
  const dragProps = draggable
    ? {
        draggable: true,
        onDragStart: (e) => {
          e.dataTransfer.setData(PLANNING_DRAG_TYPE, String(planning.id));
          e.dataTransfer.effectAllowed = "move";
        },
      }
    : {};
  return (
    <span
      className={`${CHIP_BASE} ${CHIP_BY_STAGE[stage]} ${draggable ? "cursor-grab active:cursor-grabbing" : ""} ${className}`}
      data-stage={stage}
      title={`${name} (${t(`dashboard.calendar.chipStage.${stage}`)})`}
      {...dragProps}
      {...rest}
    >
      <StageGlyph stage={stage} className="h-3 w-3" />
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}
