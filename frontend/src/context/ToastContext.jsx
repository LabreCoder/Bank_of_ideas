import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

// Toasts (UX review Phase 1, decision D-7 approved by the user on 2026-12-14;
// docs/ux-review/01-analysis-plan-and-execution.md). One place where the app says what just
// happened: "Idea created", "Planning deleted"... with an optional action ("Undo", "Open").
//
//   const { notify } = useToast();
//   notify({ message: t("..."), action: { label: t("common.toast.undo"), onClick: undo } });
//
// - tone: "success" (default) | "error". Errors stay until dismissed when they have no action.
// - A toast with an action stays 10 s, a plain one 5 s; hovering or focusing it pauses the timer.
// - At most 3 at once (the oldest leaves).
// - The region is aria-live="polite" (role="status"): screen readers read each new message.
const ToastContext = createContext({ notify: () => null, dismiss: () => {} });

const MAX_TOASTS = 3;
let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);

  const notify = useCallback(({ message, tone = "success", action = null, duration }) => {
    const id = nextId++;
    const ms = duration ?? (action ? 10000 : tone === "error" ? 0 : 5000);
    setToasts((list) => [...list.slice(-(MAX_TOASTS - 1)), { id, message, tone, action, ms }]);
    return id;
  }, []);

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

function ToastRegion({ toasts, onDismiss }) {
  const { t } = useTranslation();
  return (
    // Above the phone's bottom bar (md:hidden, ~60 px) and the page; under dialogs (z-[70]).
    <div
      role="status"
      aria-live="polite"
      aria-label={t("common.toast.region")}
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[65] flex flex-col items-center gap-2 px-3 md:bottom-6"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const { t } = useTranslation();
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.ms);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!toast.ms || paused) return undefined;
    startedAt.current = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, toast.id, toast.ms, onDismiss]);

  const runAction = () => {
    onDismiss(toast.id);
    toast.action.onClick();
  };

  const toneClass =
    toast.tone === "error"
      ? "border-status-red-border bg-status-red-bg text-status-red-fg"
      : "border-ui-border bg-ui-surface text-ui-text-primary";

  return (
    <div
      className={`animate-fade-in pointer-events-auto flex w-full max-w-md min-w-0 items-center gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${toneClass}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={runAction}
          className="shrink-0 font-semibold text-ui-accent hover:text-ui-accent-strong"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={t("common.toast.dismiss")}
        className="shrink-0 rounded px-1 text-ui-text-muted hover:text-ui-text-primary"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
