import { useTranslation } from "react-i18next";
import { STAGES, showsStatusDetail } from "../../utils/stage";
import { planningStatusLabel, stageLabel } from "../../utils/labels";

// Maturity scale indicator (Stage 2). Icon shape + label,
// so it doesn't rely on color alone (WCAG 1.4.1).

export function StageGlyph({ stage, className = "h-3.5 w-3.5" }) {
  const common = { className: `shrink-0 ${className}`, viewBox: "0 0 14 14", "aria-hidden": true };
  switch (stage) {
    case "draft":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
        </svg>
      );
    case "shaping":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "progress":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 1.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
        </svg>
      );
    case "shipped":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="6.25" fill="currentColor" />
          <path d="M4.3 7.2l1.8 1.8 3.6-3.8" fill="none" stroke="rgb(var(--color-ui-surface))" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".6" />
          <path d="M3.5 10.5l7-7" stroke="currentColor" strokeWidth="1.5" opacity=".6" />
        </svg>
      );
  }
}

// Stage label, with the current status (a planning status value) as a detail while it is still open.
export function StageChip({ stage, status, className = "" }) {
  useTranslation(); // re-renders when the language changes
  const shown = STAGES[stage] ? stage : "shaping";
  const detail = status && showsStatusDetail(stage) ? status : null;
  return (
    <span className={`stage-chip min-w-0 max-w-full ${className}`} data-stage={stage}>
      <StageGlyph stage={stage} />
      <span className="shrink-0">{stageLabel(shown)}</span>
      {detail && <span className="min-w-0 truncate font-normal text-ui-text-muted">· {planningStatusLabel(detail)}</span>}
    </span>
  );
}

// 4-step meter (Draft → Shipped). Decorative: the label already states the stage.
export function StageMeter({ stage, className = "" }) {
  const level = STAGES[stage]?.level ?? 0;
  return (
    <span className={`stage-meter ${className}`} data-stage={stage} aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <i key={n} className={n <= level ? "on" : ""} />
      ))}
    </span>
  );
}

// Card class per stage: dashed outline (Draft), solid (Shaping),
// accent border + light fill (In progress), "done" green border + fill (Shipped,
// user choice of 2026-12-30), faded (Archived or inactive idea).
export function stageCardClass(stage, { inactive = false, interactive = true } = {}) {
  return [
    "stage-card",
    interactive ? "stage-card-interactive" : "",
    inactive ? "is-inactive" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// Text marker for an inactive idea (doesn't rely on the fading alone).
export function InactiveTag({ className = "" }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex w-max items-center rounded-full border border-dashed border-ui-text-muted px-2 text-[11px] leading-[18px] text-ui-text-muted ${className}`}>
      {t("layout.stage.inactive")}
    </span>
  );
}
