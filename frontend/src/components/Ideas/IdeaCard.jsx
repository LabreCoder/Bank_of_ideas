import { InactiveTag, StageChip, StageMeter, stageCardClass } from "../ui";
import { formatShortDate, toLocalDate } from "../../utils/dateFormat";

// Iniciais do responsável (ex.: "Ana Souza" -> "AS").
function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// Prazo no rodapé: atrasado em vermelho, próximo (até 3 dias) em âmbar, senão a data.
function DueLabel({ dueDate, stage }) {
  if (!dueDate) return <span className="text-ui-text-muted">No date</span>;
  const due = toLocalDate(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due - today) / 86400000);
  const open = stage === "shaping" || stage === "progress";
  if (open && days < 0) return <span className="num font-medium text-status-red-fg">{Math.abs(days)}d late</span>;
  if (open && days <= 3) return <span className="num font-medium text-status-amber-fg">{days === 0 ? "today" : `in ${days}d`}</span>;
  return <span className="num">{formatShortDate(dueDate)}</span>;
}

// Cartão da ideia (Etapa 2): borda/preenchimento mostram o estágio de maturidade.
// `data-tour` (opcional): alvo do tour de boas-vindas (a lista passa só no primeiro card).
export default function IdeaCard({ idea, stage, planningStatus, dueDate, categoryColor, onOpen, "data-tour": dataTour }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(idea)}
      data-stage={stage}
      data-tour={dataTour}
      className={`${stageCardClass(stage, { inactive: !idea.is_active })} flex flex-col items-stretch gap-2.5 p-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <StageChip stage={stage} status={planningStatus} />
        <StageMeter stage={stage} />
      </div>

      <h3 className="min-w-0 text-[15px] font-semibold leading-snug text-ui-text-primary [overflow-wrap:anywhere]">
        {idea.name}
      </h3>
      {!idea.is_active && <InactiveTag />}

      <p
        className={`line-clamp-2 text-sm [overflow-wrap:anywhere] ${
          idea.description ? "text-ui-text-secondary" : "italic text-ui-text-muted"
        }`}
      >
        {idea.description || "No description yet"}
      </p>

      <div className="mt-auto flex w-full min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-ui-border pt-2.5 text-xs text-ui-text-muted">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <i
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: categoryColor || "rgb(var(--color-ui-text-muted))" }}
          />
          <span className="truncate">{idea.category ? idea.category.name : "No category"}</span>
        </span>
        <DueLabel dueDate={dueDate} stage={stage} />
        <span
          title={idea.owner.name}
          aria-label={`Owner: ${idea.owner.name}`}
          className="ml-auto inline-grid h-6 w-6 shrink-0 place-items-center rounded-full border border-ui-border text-[10px] font-semibold text-ui-text-secondary"
        >
          {initials(idea.owner.name)}
        </span>
      </div>
    </button>
  );
}
