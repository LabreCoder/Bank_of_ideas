import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonClass } from "./Button.jsx";

// "More" menu for rows with many actions (UX review UX-20, docs/ux-review/01-analysis-plan-and-execution.md;
// a "More" menu was one of the new pieces of decision D-7). The everyday action stays visible next
// to it; the rest, and the destructive ones (in red), wait behind one button.
//
// items: [{ id, label, onClick, danger?, disabled?, hint? }]. label: the visible label; ariaLabel
// (optional): the menu button's accessible name (e.g. "More actions for Ana").
export default function MoreMenu({ items, ariaLabel, disabled = false }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    // Focus goes to the first item that can be used.
    rootRef.current?.querySelector('[role="menuitem"]:not([disabled])')?.focus();
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Up / Down move between the items.
  const onMenuKeyDown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const list = [...rootRef.current.querySelectorAll('[role="menuitem"]:not([disabled])')];
    const index = list.indexOf(document.activeElement);
    const next = list[(index + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length];
    next?.focus();
  };

  if (items.length === 0) return null;
  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={buttonClass({ variant: "secondary", size: "xs" })}
      >
        {t("common.actions.more")}
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          id={menuId}
          role="menu"
          onKeyDown={onMenuKeyDown}
          className="absolute left-0 top-full z-40 mt-1 min-w-[12rem] rounded-md border border-ui-border bg-ui-surface p-1 shadow-lg"
        >
          {items.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.hint}
                aria-label={item.hint ? `${item.label}. ${item.hint}` : undefined}
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={`block w-full rounded px-3 py-1.5 text-left text-sm transition-colors hover:bg-ui-surface-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.danger ? "text-status-red-fg" : "text-ui-text-primary"
                }`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
