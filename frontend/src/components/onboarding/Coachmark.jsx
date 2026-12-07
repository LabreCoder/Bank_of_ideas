import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trans, useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { TOUR_BY_ID } from "./tours";
import { splitBold } from "../../utils/tours";
import { Button } from "../ui";

const GAP = 10;
const MARGIN = 16;
const MOBILE_MAX = 767;
// With no target after this long, the balloon waits in the corner (it keeps looking).
const FIND_TIMEOUT_MS = 3000;
// Preferred target hasn't appeared yet (list loading)? Wait a bit before using the fallback.
const FALLBACK_GRACE_MS = 1200;
// Target taller than this (e.g. the whole list): the balloon goes to the corner.
const TALL_TARGET = 0.6;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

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

// Is the person typing in a field outside the balloon? Then the balloon doesn't take focus (B-7).
function typingOutside() {
  const el = document.activeElement;
  if (!el || el === document.body || el.closest?.("[data-coachmark]")) return false;
  return el.matches?.("input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable='true']");
}

// Text with **bold** labels (the names of buttons and fields on screen).
function RichText({ text }) {
  return splitBold(text).map((part, i) =>
    part.bold ? (
      <strong key={i} className="font-semibold text-ui-text-primary">
        {part.text}
      </strong>
    ) : (
      <span key={i}>{part.text}</span>
    )
  );
}

// Tour balloon (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2).
// - Header: the tour, a progress bar and a list to jump to any step; ✕ closes.
// - Back / Next (Finish on the last one). In "Learn by doing", steps with an action show
//   "Your turn: …" and move on by themselves when the person does it.
// - On the step's screen, points at the `data-tour` element (outline via .tour-target) and keeps
//   looking for it during the whole step: when the page re-renders (filters, Everyone / Only
//   mine), the balloon follows the new element (B-2, B-3).
// - If the person leaves the step's screen, the balloon becomes a "bridge": "Go there" or continue.
// - After the last step, the end card suggests the next tour of the flow.
// - Doesn't trap focus: the person can use the real button the step shows.
// - Sits below the top bar and menus (z-[25] < z-30); on mobile, above the bottom bar.
export default function Coachmark() {
  const { sessionExpired } = useAuth();
  const onboarding = useOnboarding();
  const step = onboarding?.currentStep;
  const ended = onboarding?.ended;
  // While the tour moves to another screen the balloon waits, so the old step never shows
  // as a "This step is on …" bridge for a moment (see OnboardingContext `moving`).
  const visible = Boolean(step && !sessionExpired && !onboarding?.moving);
  const [announcement, setAnnouncement] = useState("");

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
  const previousKey = useRef(step || ended?.id);
  const key = step || (ended && !sessionExpired ? `end-${ended.id}` : null);
  useEffect(() => {
    const had = previousKey.current;
    previousKey.current = key;
    if (key || !had) return; // only when an open tour (or end card) has just closed
    focusedStep.current = null;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (!lost) return;
    const back = lastOutsideFocus.current;
    if (back && document.contains(back)) back.focus({ preventScroll: true });
    else document.getElementById("main")?.focus({ preventScroll: true });
  }, [key]);

  if (!onboarding) return null;
  const autoFocus = focusedStep.current !== key;
  const onFocused = (focusedKey, message) => {
    focusedStep.current = focusedKey;
    setAnnouncement(message || "");
  };

  return (
    <>
      {/* Read by screen readers when the balloon doesn't take focus (the person is typing). */}
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
      {visible &&
        createPortal(
          <CoachmarkBody key={step} step={step} onboarding={onboarding} autoFocus={autoFocus} onFocused={onFocused} />,
          document.body
        )}
      {!visible &&
        ended &&
        !sessionExpired &&
        createPortal(
          <EndCard key={ended.id} tour={ended} onboarding={onboarding} autoFocus={autoFocus} onFocused={onFocused} />,
          document.body
        )}
    </>
  );
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= MOBILE_MAX);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= MOBILE_MAX);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  // Mobile: the balloon is fixed at the bottom; reserve space at the end of the page so it
  // doesn't permanently cover the screen's "Save" / "Create".
  useEffect(() => {
    if (!isMobile) return undefined;
    document.body.classList.add("tour-balloon-open");
    return () => document.body.classList.remove("tour-balloon-open");
  }, [isMobile]);
  return isMobile;
}

const MOBILE_SHEET = "fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] max-h-[45vh] overflow-y-auto";
const CORNER = "fixed bottom-6 right-6 w-[min(24rem,calc(100vw-2rem))]";
// Frame in the theme's accent color (2px) + header band: the tour box never looks like one of
// the page's cards, in light or dark mode and in any of the 10 accent themes.
const BALLOON =
  "z-[25] min-w-0 overflow-hidden rounded-lg border-2 border-accent-600 bg-ui-surface text-ui-text-primary shadow-xl outline-none";

function CoachmarkBody({ step, onboarding, autoFocus, onFocused }) {
  const { t } = useTranslation();
  const { tour, steps, index, view, onCurrentRoute: onRoute, mode } = onboarding;
  const meta = steps[index];
  const titleId = useId();
  const textId = useId();
  const pickerId = useId();
  const balloonRef = useRef(null);
  const [target, setTarget] = useState(null);
  const [searching, setSearching] = useState(true);
  const [pos, setPos] = useState(null);
  const [spot, setSpot] = useState(null);
  const isMobile = useIsMobile();
  const isFirst = index <= 0;
  const isLast = index === steps.length - 1;
  const targetKey = JSON.stringify(view.target);
  const waitsForAction = Boolean(meta.practice) && mode === "practice";

  // Looks for the target on screen during the whole step. The preferred one (the 1st in the
  // list, e.g. the first card) counts right away; a fallback (e.g. the whole list) only after
  // a short wait, so it doesn't point at the list while the cards load. When the element is
  // replaced (the page re-rendered) or a better one appears, the balloon moves to it.
  useEffect(() => {
    if (!onRoute) {
      setTarget(null);
      setSearching(false);
      return undefined;
    }
    setSearching(true);
    const names = Array.isArray(view.target) ? view.target : [view.target];
    // Set by the timer below (not Date.now: a frozen clock, as in tests, would never end it).
    let graceOver = false;
    let current = null;
    let currentRank = Infinity;
    let frame = 0;
    const check = () => {
      frame = 0;
      const found = findTarget(names);
      const lost = current && (!document.contains(current) || current.getClientRects().length === 0);
      if (!found) {
        if (lost) {
          current = null;
          currentRank = Infinity;
          setTarget(null);
        }
        return;
      }
      if (found.el === current) return;
      const allowed = found.rank === 0 || graceOver;
      if (!allowed) return;
      if (!current || lost || found.rank <= currentRank) {
        current = found.el;
        currentRank = found.rank;
        setTarget(found.el);
        setSearching(false);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    const graceTimer = setTimeout(() => {
      graceOver = true;
      schedule();
    }, FALLBACK_GRACE_MS);
    const timer = setTimeout(() => setSearching(false), FIND_TIMEOUT_MS);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      clearTimeout(graceTimer);
      clearTimeout(timer);
    };
  }, [onRoute, targetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Highlights the target and brings it into view if it isn't (tall target: its start).
  useEffect(() => {
    if (!target) return undefined;
    target.classList.add("tour-target");
    const r = target.getBoundingClientRect();
    const tall = r.height > window.innerHeight * TALL_TARGET;
    const inView = r.top >= 64 && r.bottom <= window.innerHeight - (isMobile ? window.innerHeight * 0.45 : 0);
    if (!inView) {
      target.scrollIntoView({ block: tall ? "start" : "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    return () => target.classList.remove("tour-target");
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  // Position: below the target, or above if it doesn't fit; on mobile, fixed at the bottom.
  useLayoutEffect(() => {
    const place = () => {
      const mobile = window.innerWidth <= MOBILE_MAX;
      const r = target && document.contains(target) ? target.getBoundingClientRect() : null;
      // Spotlight: the hole in the dimmed page follows the target (also on mobile).
      const s = r && (r.width > 0 || r.height > 0) ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      setSpot((prev) =>
        prev && s && prev.top === s.top && prev.left === s.left && prev.width === s.width && prev.height === s.height
          ? prev
          : s
      );
      if (!r || mobile || !balloonRef.current) {
        setPos(null);
        return;
      }
      const b = balloonRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (r.height > vh * TALL_TARGET || (r.width === 0 && r.height === 0)) {
        // Large target (whole list) or hidden: the balloon in the corner doesn't cover the content.
        setPos("corner");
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

  // When the step changes, focus moves to the balloon (keyboard and screen reader follow
  // along) — unless the person is typing in a field: then the step is only announced.
  useEffect(() => {
    if (!autoFocus) return;
    if (typingOutside()) {
      onFocused(step, t("onboarding.balloon.announce", { tour: tour.title, step: index + 1, total: steps.length, title: meta.title }));
      return;
    }
    balloonRef.current?.focus({ preventScroll: true });
    onFocused(step, "");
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
  // Where the balloon goes:
  // - corner / bottom sheet: off the step's screen (bridge), on mobile, target too tall, or no
  //   target after the search gave up;
  // - next to the target once its place is known;
  // - while the target is still being looked for (or just found and not yet measured), the
  //   balloon stays invisible. Before, it showed in the corner for a moment on every Next and
  //   then jumped to its place (flash reported by the user on 2026-12-06).
  const floating = bridge || isMobile || pos === "corner" || (!target && !searching);
  const placing = !floating && !pos;
  const style = floating || placing ? undefined : { position: "fixed", top: pos.top, left: pos.left };
  const progress = Math.round(((index + 1) / steps.length) * 100);

  return (
    <>
    {/* Light dimming of the page with a hole on the target, so the step's element and the
        balloon stand out (user request, 2026-12-06). pointer-events: none — the page stays
        usable (the person can click the real button, as "Learn by doing" asks). Only when the
        target is on screen; the top bar (z-30) stays above it. */}
    {spot && !bridge && (
      <div
        aria-hidden="true"
        className="tour-spotlight pointer-events-none fixed z-[24] rounded-lg"
        style={{ top: spot.top - 6, left: spot.left - 6, width: spot.width + 12, height: spot.height + 12 }}
      />
    )}
    <div
      ref={balloonRef}
      data-coachmark=""
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={textId}
      onKeyDown={onKeyDown}
      style={style}
      className={`${BALLOON} ${floating || placing ? (isMobile ? MOBILE_SHEET : CORNER) : "w-[min(24rem,calc(100vw-2rem))]"} ${
        placing ? "pointer-events-none opacity-0" : ""
      }`}
    >
      {/* Header band in the theme's accent color: it tells at a glance that this box is the tour
          (before, the balloon had the same surface as the page's cards). */}
      <div className="bg-accent-600 px-4 pb-2 pt-2.5 text-white">
        <div className="flex items-start justify-between gap-3">
          <p className="num min-w-0 flex-1 text-[11px] font-semibold uppercase tracking-wide [overflow-wrap:anywhere]">
            {t("onboarding.balloon.header", { tour: tour.title, step: index + 1, total: steps.length })}
          </p>
          <button
            type="button"
            onClick={() => onboarding.close()}
            aria-label={t("onboarding.balloon.close")}
            title={t("onboarding.balloon.closeHint")}
            className="-mr-1 -mt-1 shrink-0 rounded p-1 text-white/80 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/30"
          role="progressbar"
          aria-label={t("onboarding.balloon.progress")}
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={index + 1}
        >
          <div className="h-full rounded-full bg-white transition-[width] motion-reduce:transition-none" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="px-4 pb-4 pt-3">
      <h2 id={titleId} className="text-sm font-semibold [overflow-wrap:anywhere]">
        {meta.title}
      </h2>
      <div id={textId}>
        {bridge ? (
          <p className="mt-2 text-sm text-ui-text-secondary">
            <Trans
              i18nKey="onboarding.balloon.bridge"
              values={{ page: view.page }}
              components={{ page: <span className="font-medium text-ui-text-primary" /> }}
            />
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-sm text-ui-text-secondary">
              <RichText text={view.text} />
            </p>
            {view.doText && (
              <p className="mt-2 rounded-md bg-ui-surface-2 px-3 py-2 text-sm text-ui-text-secondary">
                <RichText text={view.doText} />
              </p>
            )}
          </>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {bridge && (
          <Button size="sm" onClick={() => onboarding.goToCurrent()}>
            {t("onboarding.balloon.goThere")}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => onboarding.back()} disabled={isFirst}>
          {t("common.actions.back")}
        </Button>
        <Button
          size="sm"
          variant={bridge || waitsForAction ? "secondary" : "primary"}
          onClick={() => onboarding.next()}
        >
          {waitsForAction ? t("onboarding.balloon.skipStep") : isLast ? t("onboarding.balloon.finish") : t("common.actions.next")}
        </Button>
        {/* Jump to any step (forward or back by more than one). */}
        <label htmlFor={pickerId} className="sr-only">
          {t("onboarding.balloon.goToStep")}
        </label>
        <span id={`${pickerId}-hint`} className="sr-only">
          {t("onboarding.balloon.goToStepHint")}
        </span>
        <select
          id={pickerId}
          value={pickedStep}
          aria-describedby={`${pickerId}-hint`}
          onKeyDown={onPickerKeyDown}
          onChange={onPickerChange}
          onBlur={() => setPickedStep(step)}
          className="ml-auto max-w-[9rem] rounded border-0 bg-transparent p-0 pr-6 text-xs text-ui-text-muted hover:text-ui-text-primary focus:ring-2 focus:ring-ui-accent"
        >
          {steps.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1}. {s.title}
            </option>
          ))}
        </select>
      </div>
      </div>
    </div>
    </>
  );
}

// "Platform tour" -> "Platform" (so the sentences don't say "tour tour"). A title that starts
// with the word, as in Portuguese ("Tour da plataforma"), loses it too: "o tour da plataforma".
const tourName = (tour) => tour.title.replace(/ tour$/i, "").replace(/^tour\s+/i, "");

// After the last step: "You finished the Ideas tour" and the next tour of the flow.
function EndCard({ tour, onboarding, autoFocus, onFocused }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const titleId = useId();
  const textId = useId();
  const isMobile = useIsMobile();
  const next = tour.next ? TOUR_BY_ID[tour.next] : null;
  const hasNext = next && onboarding.stepsOf(next).length > 0;

  useEffect(() => {
    if (!autoFocus) return;
    ref.current?.focus({ preventScroll: true });
    onFocused(`end-${tour.id}`, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      data-coachmark=""
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={textId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onboarding.dismissEnd();
        }
      }}
      className={`${BALLOON} ${isMobile ? MOBILE_SHEET : CORNER}`}
    >
      <p className="bg-accent-600 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-white">
        {t("onboarding.end.header")}
      </p>
      <div className="px-4 pb-4 pt-3">
      <h2 id={titleId} className="text-sm font-semibold [overflow-wrap:anywhere]">
        {t("onboarding.end.title", { name: tourName(tour) })}
      </h2>
      <p id={textId} className="mt-1.5 text-sm text-ui-text-secondary">
        {hasNext
          ? t("onboarding.end.next", { title: next.title, description: next.description })
          : t("onboarding.end.allSeen")}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {hasNext && (
          <Button size="sm" onClick={() => onboarding.start(next.id)}>
            {t("onboarding.end.startNext", { name: tourName(next) })}
          </Button>
        )}
        <Button size="sm" variant={hasNext ? "ghost" : "primary"} onClick={() => onboarding.dismissEnd()}>
          {t("common.actions.done")}
        </Button>
      </div>
      </div>
    </div>
  );
}
