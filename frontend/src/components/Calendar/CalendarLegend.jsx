import { useTranslation } from "react-i18next";
import { StageGlyph } from "../ui";
import { stageLabel } from "../../utils/labels";

// Plannings only go through these stages (Draft is an idea without a planning).
const LEGEND_STAGES = ["shaping", "progress", "shipped", "archived"];

// Hint per view: dashboard.calendar.hints.<view> (month when the view is unknown).
const VIEWS = ["month", "week", "day"];

export default function CalendarLegend({ view = "month" }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ui-text-muted">
      <span className="font-medium text-ui-text-secondary">{t("dashboard.calendar.legend")}</span>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {LEGEND_STAGES.map((stage) => (
          <li
            key={stage}
            className={`flex items-center gap-1 ${
              stage === "progress" ? "text-ui-accent" : stage === "shipped" ? "text-status-emerald-fg" : "text-ui-text-secondary"
            }`}
          >
            <StageGlyph stage={stage} className="h-3 w-3" />
            <span>{stageLabel(stage)}</span>
          </li>
        ))}
      </ul>
      <span>{t(`dashboard.calendar.hints.${VIEWS.includes(view) ? view : "month"}`)}</span>
    </div>
  );
}
