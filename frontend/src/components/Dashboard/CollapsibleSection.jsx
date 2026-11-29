import { useId, useState } from "react";

// Seção recolhível que guarda o calendário completo (Month/Week/Day).
// Os componentes do calendário em si não mudam.
export default function CollapsibleSection({ title, subtitle, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <section className="panel">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-baseline gap-2 px-4 py-3 text-left"
      >
        <span className="text-sm font-semibold text-ui-text-primary">{title}</span>
        {subtitle && <small className="text-xs text-ui-text-muted">{subtitle}</small>}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={`ml-auto h-4 w-4 shrink-0 self-center text-ui-text-muted transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div id={panelId} className="border-t border-ui-border p-3 md:p-4">
          {children}
        </div>
      )}
    </section>
  );
}
