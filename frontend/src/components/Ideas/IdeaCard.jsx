import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { InactiveTag, StageChip, StageMeter, stageCardClass } from "../ui";
import { formatShortDate, toLocalDate } from "../../utils/dateFormat";

// Owner initials (e.g. "Ana Souza" -> "AS").
function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// Deadline in the footer: overdue in red, soon (within 3 days) in amber, otherwise the date.
function DueLabel({ dueDate, stage }) {
  const { t } = useTranslation();
  if (!dueDate) return <span className="text-ui-text-muted">{t("ideas.card.noDate")}</span>;
  const due = toLocalDate(dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due - today) / 86400000);
  const open = stage === "shaping" || stage === "progress";
  if (open && days < 0) return <span className="num font-medium text-status-red-fg">{t("ideas.card.daysLate", { days: Math.abs(days) })}</span>;
  if (open && days <= 3) return <span className="num font-medium text-status-amber-fg">{days === 0 ? t("ideas.card.today") : t("ideas.card.inDays", { days })}</span>;
  return <span className="num">{formatShortDate(dueDate)}</span>;
}

// Idea card (Stage 2): border/fill show the maturity stage.
// `data-tour` (optional): target of the welcome tour (the list passes it only on the first card).
// highlighted: the idea was just created (UX review UX-03): the card is scrolled into view and
// ringed for a few seconds.
export default function IdeaCard({ idea, stage, planningStatus, dueDate, categoryColor, onOpen, highlighted = false, "data-tour": dataTour }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => {
    if (!highlighted || !ref.current) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    ref.current.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [highlighted]);
  // UX review (UX-36): a link to the idea's address, not a <button> holding a heading and a
  // paragraph (invalid content, and the whole card became the button's name). onOpen stays for
  // callers that pass it; the link already opens /ideas/:id.
  void onOpen;
  return (
    <Link
      ref={ref}
      to={`/ideas/${idea.id}`}
      data-stage={stage}
      data-tour={dataTour}
      className={`${stageCardClass(stage, { inactive: !idea.is_active })} flex flex-col items-stretch gap-2.5 p-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600${highlighted ? " ring-2 ring-accent-500 ring-offset-2 ring-offset-ui-page" : ""}`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {/* UX review D-2: only the stage on cards; the planning status lives on the planning page. */}
        <StageChip stage={stage} />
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
        {idea.description || t("ideas.card.noDescription")}
      </p>

      <div className="mt-auto flex w-full min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-ui-border pt-2.5 text-xs text-ui-text-muted">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <i
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: categoryColor || "rgb(var(--color-ui-text-muted))" }}
          />
          <span className="truncate">{idea.category ? idea.category.name : t("ideas.fields.noCategory")}</span>
        </span>
        <DueLabel dueDate={dueDate} stage={stage} />
        <span
          title={idea.owner.name}
          aria-label={t("ideas.fields.ownerIs", { name: idea.owner.name })}
          className="ml-auto inline-grid h-6 w-6 shrink-0 place-items-center rounded-full border border-ui-border text-[10px] font-semibold text-ui-text-secondary"
        >
          {initials(idea.owner.name)}
        </span>
      </div>
    </Link>
  );
}
