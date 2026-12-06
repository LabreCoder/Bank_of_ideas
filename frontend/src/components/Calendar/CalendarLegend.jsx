import { StageGlyph } from "../ui";
import { STAGES } from "../../utils/stage";

// Plannings only go through these stages (Draft is an idea without a planning).
const LEGEND_STAGES = ["shaping", "progress", "shipped", "archived"];

const VIEW_HINT = {
  month: "Glyphs and counts show plannings with items due that day",
  week: "Each day lists plannings and their checklist items due",
  day: "Plannings with checklist items due on this day",
};

export default function CalendarLegend({ view = "month" }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ui-text-muted">
      <span className="font-medium text-ui-text-secondary">Legend</span>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {LEGEND_STAGES.map((stage) => (
          <li
            key={stage}
            className={`flex items-center gap-1 ${stage === "progress" || stage === "shipped" ? "text-ui-accent" : "text-ui-text-secondary"}`}
          >
            <StageGlyph stage={stage} className="h-3 w-3" />
            <span>{STAGES[stage].label}</span>
          </li>
        ))}
      </ul>
      <span>{VIEW_HINT[view] || VIEW_HINT.month}</span>
    </div>
  );
}
