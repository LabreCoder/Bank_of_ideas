import { useRef } from "react";
import { createPortal } from "react-dom";
import { useDialogFocus } from "../../hooks/useDialogFocus";

// Side panel over a list (UX review D-4, approved by the user on 2026-12-14;
// docs/ux-review/01-analysis-plan-and-execution.md): the detail opens beside the list, which stays
// in place behind it, as the idea drawer already did. Backdrop click and Esc close it (closing is a
// navigation, so the screen's unsaved-changes guard still asks first). Focus is kept inside.
// Portal to <body>: the page fades in (opacity creates a stacking context), and z-40 must cover
// the whole screen.
export default function SidePanel({ onClose, labelledBy, width = "max-w-[960px]", children }) {
  const panelRef = useRef(null);
  const { trapTab } = useDialogFocus(panelRef);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      // A field being typed in saves on blur: blur it first so that save runs (UX-18).
      const active = document.activeElement;
      if (active && e.currentTarget.contains(active) && typeof active.blur === "function") active.blur();
      onClose();
      return;
    }
    trapTab(e);
  };

  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        className={`h-full w-full ${width} overflow-y-auto border-l border-ui-border bg-ui-page p-5 shadow-2xl sm:p-6`}
      >
        {children}
      </aside>
    </div>,
    document.body
  );
}
