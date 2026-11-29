import { StageGlyph } from "../ui";
import { stageFromPlanningStatus } from "../../utils/stage";

// Classes do chip por estágio (Etapa 2): tracejado = Shaping, cor de destaque =
// In progress / Shipped, esmaecido + riscado = Archived. O glifo reforça o
// estágio sem depender só da cor.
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

// Chip compacto (não interativo): vai dentro de botões do calendário.
export default function PlanningChip({ planning, className = "" }) {
  const stage = planningStage(planning);
  const name = planning.idea?.name || "Untitled";
  return (
    <span className={`${CHIP_BASE} ${CHIP_BY_STAGE[stage]} ${className}`} data-stage={stage} title={`${name} (${stage})`}>
      <StageGlyph stage={stage} className="h-3 w-3" />
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}
