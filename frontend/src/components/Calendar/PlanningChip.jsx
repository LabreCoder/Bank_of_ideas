import { useTranslation } from "react-i18next";
import { StageGlyph } from "../ui";
import { stageFromPlanningStatus } from "../../utils/stage";

// Chip classes per stage (Stage 2): dashed = Shaping, accent color =
// In progress / Shipped, faded + struck through = Archived. The glyph reinforces the
// stage without relying on color alone.
const CHIP_BASE = "flex min-w-0 items-center gap-1 rounded border px-1 py-0.5 text-[11px] leading-4";
const CHIP_BY_STAGE = {
  draft: "border-dashed border-ui-text-muted/60 text-ui-text-muted",
  shaping: "border-dashed border-ui-text-muted text-ui-text-secondary",
  progress: "border-ui-accent bg-ui-accent-soft text-ui-accent",
  shipped: "border-ui-accent bg-ui-accent-soft font-semibold text-ui-accent",
  archived: "border-ui-border text-ui-text-muted opacity-60 line-through",
};

export function planningStage(planning) {
  return stageFromPlanningStatus(planning.status);
}

// Compact chip (not interactive): goes inside calendar buttons.
export default function PlanningChip({ planning, className = "" }) {
  const { t } = useTranslation();
  const stage = planningStage(planning);
  const name = planning.idea?.name || t("dashboard.calendar.untitled");
  return (
    <span className={`${CHIP_BASE} ${CHIP_BY_STAGE[stage]} ${className}`} data-stage={stage} title={`${name} (${t(`dashboard.calendar.chipStage.${stage}`)})`}>
      <StageGlyph stage={stage} className="h-3 w-3" />
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}
