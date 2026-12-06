import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { Button } from "../ui";
import { STEP_META, TOUR_BY_ID, stepText } from "./tours";

const GAP = 10;
const MARGIN = 16;
const MOBILE_MAX = 767;
const FIND_TIMEOUT_MS = 3000;
// Target taller than this (e.g. the whole list): the balloon goes to the corner.
const TALL_TARGET = 0.6;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// Preferred target hasn't appeared yet (list loading)? Wait a bit before using the fallback.
const FALLBACK_GRACE_MS = 1200;

// First visible target in the list, with its position in the list (0 = the preferred one).
// Visible: the top menu disappears on mobile and the bottom bar on desktop.
function findTarget(names) {
  for (let rank = 0; rank < names.length; rank++) {
    for (const el of document.querySelectorAll(`[data-tour="${names[rank]}"]`)) {
      if (el.getClientRects().length > 0) return { el, rank };
    }
  }
  return null;
}

// Tour balloon (docs/tours-and-help/04-plan-and-execution.md §9): guided step by step.
// - Back / Next (Finish on the last one), a list to jump to any step and ✕ to close.
// - On the step's screen, points at the `data-tour` element (outline via .tour-target). If the
//   target doesn't exist (e.g. empty list), the balloon stays in the corner with the same text.
// - If the person leaves the step's screen, the balloon becomes a "bridge": "Go there" or continue.
// - Doesn't trap focus: the person can use the real button the step shows.
// - Sits below the top bar and menus (z-[25] < z-30); on mobile, above the bottom bar.
export default function Coachmark() {
  const { sessionExpired } = useAuth();
  const onboarding = useOnboarding();
  const step = onboarding?.currentStep;
  const visible = Boolean(step && !sessionExpired && STEP_META[step]);

  // Focus (review of 2026-12-06):
  // - remembers the last focused element outside the balloon; when the tour closes (✕, Esc,
  //   Finish), focus returns to it instead of falling to <body>;
  // - the balloon only grabs focus when the step changes. Hidden by the session-expired
  //   notice and shown again, it doesn't steal focus from the field the person was using.
  const lastOutsideFocus = useRef(null);
  const focusedStep = useRef(null);
  useEffect(() => {
    const onFocusIn = (e) => {
      if (!e.target.closest?.("[data-coachmark]")) lastOutsideFocus.current = e.target;
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, []);
  const previousStep = useRef(step);
  useEffect(() => {
    const hadTour = previousStep.current;
    previousStep.current = step;
    if (step || !hadTour) return; // only when an open tour has just closed
    focusedStep.current = null;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (!lost) return;
    const back = lastOutsideFocus.current;
    if (back && document.contains(back)) back.focus({ preventScroll: true });
    else document.getElementById("main")?.focus({ preventScroll: true });
  }, [step]);

  if (!visible) return null;
  const autoFocus = focusedStep.current !== step;
  return createPortal(
    <CoachmarkBody
      key={step}
      step={step}
      onboarding={onboarding}
      autoFocus={autoFocus}
      onFocused={() => {
        focusedStep.current = step;
      }}
    />,
    document.body
  );
}

function CoachmarkBody({ step, onboarding, autoFocus, onFocused }) {
  const { isAdmin } = useAuth();
  const meta = STEP_META[step];
  const tourTitle = TOUR_BY_ID[onboarding.tourId]?.title || "Tour";
  const location = useLocation();
  const titleId = useId();
  const pickerId = useId();
  const balloonRef = useRef(null);
  const [target, setTarget] = useState(null);
  const [searching, setSearching] = useState(true);
  const [pos, setPos] = useState(null);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= MOBILE_MAX);
  const { steps, index } = onboarding;
  const isFirst = index <= 0;
  const isLast = index === steps.length - 1;
  const onRoute = onboarding.onCurrentRoute;

  // Looks for the target on screen (the page may still be loading). The preferred one (the 1st
  // in the list, e.g. the first card) counts right away; a fallback (e.g. the whole list) only
  // after a short wait, so it doesn't point at the list while the cards load.
  useEffect(() => {
    if (!onRoute) {
      setTarget(null);
      return undefined;
    }
    setSearching(true);
    const targets = Array.isArray(meta.target) ? meta.target : [meta.target];
    const startedAt = Date.now();
    let done = false;
    let observer = null;
    const settle = (el) => {
      done = true;
      setTarget(el);
      setSearching(false);
      observer?.disconnect();
    };
    const check = () => {
      if (done) return;
      const found = findTarget(targets);
      if (!found) return;
      if (found.rank === 0 || Date.now() - startedAt >= FALLBACK_GRACE_MS) settle(found.el);
    };
    check();
    if (done) return undefined;
    observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    const graceTimer = setTimeout(check, FALLBACK_GRACE_MS);
    const timer = setTimeout(() => {
      observer.disconnect();
      if (!done) setSearching(false);
    }, FIND_TIMEOUT_MS);
    return () => {
      done = true;
      observer.disconnect();
      clearTimeout(graceTimer);
      clearTimeout(timer);
    };
  }, [onRoute, meta.target, location.pathname]);

  // Highlights the target and brings it into view (tall target: its start).
  useEffect(() => {
    if (!target) return undefined;
    target.classList.add("tour-target");
    const tall = target.getBoundingClientRect().height > window.innerHeight * TALL_TARGET;
    target.scrollIntoView({ block: tall ? "start" : "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return () => target.classList.remove("tour-target");
  }, [target]);

  // Position: below the target, or above if it doesn't fit; on mobile, fixed at the bottom.
  useLayoutEffect(() => {
    const place = () => {
      const mobile = window.innerWidth <= MOBILE_MAX;
      setIsMobile(mobile);
      if (!target || mobile || !balloonRef.current || !document.contains(target)) {
        setPos(null);
        return;
      }
      const r = target.getBoundingClientRect();
      const b = balloonRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (r.height > vh * TALL_TARGET) {
        // Large target (whole list): the balloon in the corner doesn't cover the content.
        setPos(null);
        return;
      }
      let top = r.bottom + GAP;
      if (top + b.height > vh - MARGIN && r.top - GAP - b.height > MARGIN) top = r.top - GAP - b.height;
      top = Math.max(MARGIN, Math.min(top, vh - b.height - MARGIN));
      const left = Math.max(MARGIN, Math.min(r.left, vw - b.width - MARGIN));
      // Same place: keep the object so React doesn't re-render (the check runs every 500 ms).
      setPos((prev) => (prev && prev.top === top && prev.left === left ? prev : { top, left }));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const interval = setInterval(place, 500);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      clearInterval(interval);
    };
  }, [target]);

  // Mobile: the balloon is fixed at the bottom; reserve space at the end of the page so it
  // doesn't permanently cover the screen's "Save" / "Create".
  useEffect(() => {
    if (!isMobile) return undefined;
    document.body.classList.add("tour-balloon-open");
    return () => document.body.classList.remove("tour-balloon-open");
  }, [isMobile]);

  // When the step changes, focus moves to the balloon (keyboard and screen reader follow along).
  useEffect(() => {
    if (!autoFocus) return;
    balloonRef.current?.focus({ preventScroll: true });
    onFocused();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Go to step" via keyboard: on Windows, the arrow key with the list closed already fires
  // "change", and jumping to the step right away took the person off the page on every arrow
  // (WCAG 3.2.2). With the keyboard the choice only applies on Enter; with the mouse, right away.
  const [pickedStep, setPickedStep] = useState(step);
  const keyboardPick = useRef(false);
  const onPickerKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (pickedStep !== step) onboarding.goToStep(pickedStep);
      return;
    }
    const browsingKey = ["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key);
    const typeAhead = e.key.length === 1 && e.key !== " ";
    if ((browsingKey && !e.altKey) || typeAhead) keyboardPick.current = true;
  };
  const onPickerChange = (e) => {
    const value = e.target.value;
    setPickedStep(value);
    if (keyboardPick.current) {
      keyboardPick.current = false;
      return;
    }
    onboarding.goToStep(value);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onboarding.close();
    }
  };

  const bridge = !onRoute;
  const floating = bridge || isMobile || (!target && !searching) || !pos;
  const style = floating ? undefined : { position: "fixed", top: pos.top, left: pos.left };
  const floatingClass = isMobile
    ? "fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] max-h-[45vh] overflow-y-auto"
    : "fixed bottom-6 right-6 w-[min(24rem,calc(100vw-2rem))]";

  return (
    <div
      ref={balloonRef}
      data-coachmark=""
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      style={style}
      className={`z-[25] min-w-0 rounded-lg border border-ui-border bg-ui-surface p-4 text-ui-text-primary shadow-lg outline-none ${
        floating ? floatingClass : "w-[min(24rem,calc(100vw-2rem))]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-ui-text-muted [overflow-wrap:anywhere]">
            {tourTitle}
          </p>
          {/* Jump to any step (forward or back by more than one). */}
          <label htmlFor={pickerId} className="sr-only">
            Go to step
          </label>
          <span id={`${pickerId}-hint`} className="sr-only">
            Choose a step and press Enter.
          </span>
          <select
            id={pickerId}
            value={pickedStep}
            aria-describedby={`${pickerId}-hint`}
            onKeyDown={onPickerKeyDown}
            onChange={onPickerChange}
            onBlur={() => setPickedStep(step)}
            className="max-w-full rounded border-0 bg-transparent p-0 pr-6 text-xs text-ui-text-muted hover:text-ui-text-primary focus:ring-2 focus:ring-ui-accent"
          >
            {steps.map((id, i) => (
              <option key={id} value={id}>
                Step {i + 1} of {steps.length} · {STEP_META[id]?.title}
              </option>
            ))}
          </select>
          <h2 id={titleId} className="mt-0.5 text-sm font-semibold [overflow-wrap:anywhere]">
            {meta.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onboarding.close()}
          aria-label="Close the tour"
          title="Close the tour (resume it from your account menu)"
          className="shrink-0 rounded p-1 text-ui-text-muted hover:text-ui-text-primary"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      {bridge ? (
        <p className="mt-2 text-sm text-ui-text-secondary">
          This step is on <span className="font-medium text-ui-text-primary">{meta.page}</span>.
        </p>
      ) : (
        <p className="mt-2 text-sm text-ui-text-secondary">{stepText(meta, isAdmin)}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {bridge && (
          <Button size="sm" onClick={() => onboarding.goToCurrent()}>
            Go there
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => onboarding.back()} disabled={isFirst}>
          Back
        </Button>
        {isLast ? (
          <Button size="sm" variant={bridge ? "secondary" : "primary"} onClick={() => onboarding.finish()}>
            Finish
          </Button>
        ) : (
          <Button size="sm" variant={bridge ? "secondary" : "primary"} onClick={() => onboarding.next()}>
            Next
          </Button>
        )}
      </div>
    </div>
  );
}
