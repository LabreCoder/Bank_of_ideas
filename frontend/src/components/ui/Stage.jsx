import { STAGES, showsStatusDetail } from "../../utils/stage";

// Indicador da escala de maturidade (Etapa 2). Forma do ícone + rótulo,
// para não depender só da cor (WCAG 1.4.1).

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

// Rótulo do estágio, com o status atual como detalhe enquanto está em aberto.
export function StageChip({ stage, status, className = "" }) {
  const info = STAGES[stage] || STAGES.shaping;
  const detail = status && showsStatusDetail(stage) ? status : null;
  return (
    <span className={`stage-chip min-w-0 max-w-full ${className}`} data-stage={stage}>
      <StageGlyph stage={stage} />
      <span className="shrink-0">{info.label}</span>
      {detail && <span className="min-w-0 truncate font-normal text-ui-text-muted">· {detail}</span>}
    </span>
  );
}

// Medidor de 4 degraus (Draft → Shipped). Decorativo: o rótulo já diz o estágio.
export function StageMeter({ stage, className = "" }) {
  const level = STAGES[stage]?.level ?? 0;
  return (
    <span className={`stage-meter ${className}`} aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <i key={n} className={n <= level ? "on" : ""} />
      ))}
    </span>
  );
}

// Classe do cartão por estágio: contorno tracejado (Draft), sólido (Shaping),
// borda de destaque + preenchimento leve (In progress), mais forte (Shipped),
// esmaecido (Archived ou ideia inativa).
export function stageCardClass(stage, { inactive = false, interactive = true } = {}) {
  return [
    "stage-card",
    interactive ? "stage-card-interactive" : "",
    inactive ? "is-inactive" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// Marca textual para ideia inativa (não depende só do esmaecido).
export function InactiveTag({ className = "" }) {
  return (
    <span className={`inline-flex w-max items-center rounded-full border border-dashed border-ui-text-muted px-2 text-[11px] leading-[18px] text-ui-text-muted ${className}`}>
      Inactive
    </span>
  );
}
