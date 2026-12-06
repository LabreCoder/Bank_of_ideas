import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

const MARGIN = 16;
const MAX_WIDTH = 288;

// M5 — help (?) at key points (docs/tours-and-help/02-specification.md §2.5). "Disclosure" pattern:
// opens on click (not on hover); Esc, an outside click or scrolling the page close it.
// The panel is positioned relative to the viewport (fixed), always inside it, so it doesn't
// create horizontal scrolling at 320px (RT-17 and the v1 audit).
export default function HelpTip({ label, children }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const panelId = useId();
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const r = buttonRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const width = Math.min(MAX_WIDTH, vw - 2 * MARGIN);
    const left = Math.max(MARGIN, Math.min(r.left, vw - width - MARGIN));
    // Near the bottom of the screen (or the bottom bar on mobile), it opens upward.
    const vh = window.innerHeight;
    const openUp = r.bottom + 180 > vh - 72;
    setPos(openUp ? { bottom: vh - r.top + 8, left, width } : { top: r.bottom + 8, left, width });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onScrollOrResize = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open]);

  return (
    <span ref={wrapperRef} className="relative inline-flex align-middle">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(e) => {
          // Inside a link/clickable row, the (?) doesn't trigger navigation.
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-ui-border text-[11px] font-semibold leading-none text-ui-text-muted transition-colors hover:border-accent-600 hover:text-ui-text-primary"
      >
        ?
      </button>
      {open && pos && (
        <span
          id={panelId}
          role="note"
          style={{ position: "fixed", top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width }}
          className="z-40 block rounded-md border border-ui-border bg-ui-surface p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-ui-text-secondary shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
}
