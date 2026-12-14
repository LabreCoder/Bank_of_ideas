import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

// Global "+ New" (UX review D-5, approved by the user on 2026-12-14;
// docs/ux-review/01-analysis-plan-and-execution.md, Phase 3). Creating no longer means going to
// the right page first: the top bar opens the idea, planning or cycle form from anywhere.
// The keys N, P and C do the same (see useCreateShortcuts below), shown next to each item.
export const CREATE_TARGETS = [
  { id: "idea", key: "n", to: "/ideas/new" },
  { id: "planning", key: "p", to: "/planning/new" },
  // The cycle form is a modal on the Cycles page; ?new=1 opens it.
  { id: "cycle", key: "c", to: "/cycle?new=1" },
];

// The user's condition (2026-12-14): a key must never fire while someone is typing.
// Ignored in text fields, selects and editable areas, with Ctrl / Alt / Meta, on repeats, and while
// a dialog or menu is open (a modal form, a confirmation, the tour balloon's own dialog).
function isTypingTarget(el) {
  if (!el || el === document.body) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  const role = el.getAttribute?.("role");
  return role === "textbox" || role === "combobox" || role === "searchbox";
}

export function useCreateShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return;
      if (document.querySelector('[aria-modal="true"], [role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      const target = CREATE_TARGETS.find((item) => item.key === e.key.toLowerCase());
      if (!target) return;
      e.preventDefault();
      navigate(target.to);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navigate]);
}

export default function NewMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    rootRef.current?.querySelector('[role="menuitem"]')?.focus();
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

  const onMenuKeyDown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const list = [...rootRef.current.querySelectorAll('[role="menuitem"]')];
    const index = list.indexOf(document.activeElement);
    list[(index + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
  };

  const go = (to) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={t("layout.newMenu.label")}
        title={t("layout.newMenu.label")}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1 rounded-md bg-accent-600 px-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500"
      >
        <span aria-hidden="true">+</span>
        {/* Phones: "+" only, the top bar is tight there. */}
        <span className="hidden lg:inline">{t("layout.newMenu.button")}</span>
      </button>
      {open && (
        <ul
          id={menuId}
          role="menu"
          aria-label={t("layout.newMenu.label")}
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 min-w-[12rem] rounded-md border border-ui-border bg-ui-surface p-1 shadow-lg"
        >
          {CREATE_TARGETS.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                aria-keyshortcuts={item.key.toUpperCase()}
                onClick={() => go(item.to)}
                className="flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-sm text-ui-text-primary transition-colors hover:bg-ui-surface-2"
              >
                <span>{t(`layout.newMenu.items.${item.id}`)}</span>
                <kbd className="rounded border border-ui-border px-1.5 text-[11px] font-medium text-ui-text-muted">
                  {item.key.toUpperCase()}
                </kbd>
              </button>
            </li>
          ))}
          <li role="none" className="px-3 pb-1 pt-1.5 text-[11px] text-ui-text-muted">
            {t("layout.newMenu.hint")}
          </li>
        </ul>
      )}
    </div>
  );
}
