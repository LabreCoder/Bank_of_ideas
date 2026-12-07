import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { onboardingApi } from "../services/onboarding";
import { APP_WRITE_EVENT } from "../services/api";
import { useList } from "../services/queries";
import { useAuth } from "./AuthContext";
import { TOURS, TOUR_BY_ID } from "../components/onboarding/tours";
import { NAV_ITEMS } from "../router/navigationItems";
import { SETTINGS_TABS } from "../router/settingsTabs";
import {
  boldList,
  fillText,
  resolveRoute,
  routeMatches,
  stepIndex,
  stepsFor,
  tourStatus,
  TOUR_STATUS,
  writeMatches,
} from "../utils/tours";

// Guided tours (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2).
//
// - The catalog lives in components/onboarding/tours.js (texts in i18n/<lang>/tours.js, read in
//   the current language); the backend stores the progress:
//   welcome seen, tour open, current tour and step, mode and completed versions.
// - Any tour opens at any time (account menu, Settings → Tours); it moves forward, back,
//   jumps to any step and closes. Nothing depends on the data.
// - A step on another screen is saved only after the navigation happens: if the person
//   cancels "Leave without saving?", the tour stays where it was (L-3).
// - When the person does what a step shows (opens the form, saves), the tour follows them
//   to the next step, in either mode. In "Learn by doing" mode the balloon also asks
//   for it ("Your turn: …").
// - Finishing records the version completed and shows the end card, which suggests the
//   next tour of the flow.
// Mounted per account (key = user.id in MainLayout): another account, another state.

const OnboardingContext = createContext(null);

export function OnboardingProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin } = useAuth();
  // The tour texts follow the interface language: views are rebuilt when it changes.
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const [cycles] = useList("cycle");
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  // Tour just finished: the end card shows until "Done" or the next tour.
  const [ended, setEnded] = useState(null);
  // Cycle created during the tour: "Inside a cycle" opens it (otherwise the first one).
  // (a ref: the next step is chosen right after the save, before React re-renders).
  const createdCycleId = useRef(null);
  // Only the response of the newest save/read counts (quick clicks on Next).
  const requestSeq = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      const next = await onboardingApi.get();
      if (seq === requestSeq.current) {
        setData(next);
        setLoadError(false);
      }
    } catch {
      // No tours in this read; the app carries on and the Tours tab offers "Retry" (B-6).
      if (seq === requestSeq.current) setLoadError(true);
    }
  }, []);

  const save = useCallback((patch) => {
    setData((prev) => (prev ? { ...prev, ...patch, welcome_seen: prev.welcome_seen || !!patch.welcome_seen } : prev));
    const seq = ++requestSeq.current;
    onboardingApi
      .update(patch)
      .then((next) => {
        if (seq === requestSeq.current) setData(next);
      })
      .catch(() => {
        // Failed: the screen has already changed; the next read brings what was saved.
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Another tab may have changed the tour: re-read when coming back to this one.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  // ------------------------------------------------------------ where the tour is
  const tour = (data?.current_tour && TOUR_BY_ID[data.current_tour]) || null;
  const steps = useMemo(() => stepsFor(tour, isAdmin), [tour, isAdmin]);
  const index = tour ? stepIndex(steps, data?.current_step) : -1;
  const step = data?.active && steps.length ? steps[index] : null;
  const mode = data?.mode || "read";

  const firstCycleId = cycles[0]?.id;

  // Screen, target and text of a step, with the fallbacks applied (e.g. no cycle yet).
  // {areas} and {settingsTabs}: the menu and tab names as the screen writes them, in this language.
  const vars = useMemo(
    () => ({
      areas: boldList(NAV_ITEMS.map((item) => t(item.labelKey))),
      settingsTabs: boldList(SETTINGS_TABS.filter((tab) => isAdmin || !tab.adminOnly).map((tab) => t(tab.labelKey))),
    }),
    [isAdmin, t, language]
  );
  const viewOf = useCallback(
    (s) => {
      if (!s) return null;
      const route = resolveRoute(s, { cycle: createdCycleId.current ?? firstCycleId });
      const fallback = Boolean(s.fallbackRoute) && route === s.fallbackRoute && s.route !== s.fallbackRoute;
      const text = fallback ? s.fallbackText : (isAdmin && s.adminText) || s.text;
      return {
        route,
        // The pattern ("/cycle/:cycle") matches any cycle's screen, not only the one we'd open.
        matchRoute: fallback ? s.fallbackRoute : s.route,
        match: s.match,
        target: fallback ? s.fallbackTarget : s.target,
        page: fallback ? t("nav.cycles") : s.page,
        text: fillText(text, vars),
        doText: mode === "practice" && s.doText && !fallback ? fillText(s.doText, vars) : null,
      };
    },
    [firstCycleId, isAdmin, vars, mode, t, language]
  );
  const view = useMemo(() => viewOf(step), [viewOf, step]);
  const onCurrentRoute = view ? routeMatches(view.matchRoute, location, view.match) : false;

  // ------------------------------------------------------------ moving between steps
  const locationRef = useRef(location);
  locationRef.current = location;
  // Step waiting for its screen to open (saved only when the navigation happens).
  const pending = useRef(null);
  // True while the tour moves to another screen. In the first render on the new screen the
  // saved step is still the old one, which then saw itself "off its screen" and showed the
  // "This step is on …" bridge in the corner for a moment (flash seen in the user's video,
  // 2026-12-06). The balloon stays hidden until the new step is in place.
  const [moving, setMoving] = useState(false);
  const movingTimer = useRef(null);
  const stopMoving = useCallback(() => {
    clearTimeout(movingTimer.current);
    setMoving(false);
  }, []);
  useEffect(() => () => clearTimeout(movingTimer.current), []);

  const goTo = useCallback(
    (tourId, stepId, extra = {}) => {
      const t = TOUR_BY_ID[tourId];
      const s = stepsFor(t, isAdmin).find((x) => x.id === stepId);
      if (!s) return;
      setEnded(null);
      const patch = { ...extra, active: true, current_tour: tourId, current_step: stepId };
      const v = viewOf(s);
      // Only navigates if the step is on another screen: each step on the same page
      // pushing a history entry broke the browser's "Back" (review of 2026-12-06).
      if (v.route && !routeMatches(v.matchRoute, locationRef.current, v.match)) {
        pending.current = { patch, matchRoute: v.matchRoute, match: v.match };
        setMoving(true);
        // Navigation blocked ("Leave without saving?" kept the person on the form): the
        // balloon comes back on the current step instead of staying hidden.
        clearTimeout(movingTimer.current);
        movingTimer.current = setTimeout(() => setMoving(false), 1500);
        navigate(v.route);
      } else {
        pending.current = null;
        stopMoving();
        save(patch);
      }
    },
    [isAdmin, viewOf, navigate, save, stopMoving]
  );

  // The navigation happened: now the step is saved. Went somewhere else: dropped.
  useEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    if (routeMatches(p.matchRoute, location, p.match)) save(p.patch);
    stopMoving();
  }, [location, save, stopMoving]);

  const finish = useCallback(() => {
    if (!tour) return;
    const { id, version } = tour;
    setEnded(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            active: false,
            current_tour: null,
            current_step: null,
            completed: { ...(prev.completed || {}), [id]: version },
          }
        : prev
    );
    const seq = ++requestSeq.current;
    onboardingApi
      .complete(id, version)
      .then((next) => {
        if (seq === requestSeq.current) setData(next);
      })
      .catch(() => {});
  }, [tour]);

  const next = useCallback(() => {
    if (!step) return;
    if (index >= steps.length - 1) finish();
    else goTo(tour.id, steps[index + 1].id);
  }, [step, index, steps, tour, goTo, finish]);

  // ------------------------------------------------------------ the person did the step
  // Opened the screen the step points to (e.g. clicked "+" on "Capture a new idea").
  useEffect(() => {
    if (step?.practice?.route && !pending.current && routeMatches(step.practice.route, location)) next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search, step?.id]);

  // Saved what the step asks for (e.g. "Save it"). Also remembers the cycle just created.
  const stepRef = useRef(step);
  stepRef.current = step;
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    const onWrite = (e) => {
      const detail = e.detail || {};
      if (detail.method === "POST" && /^\/cycle\/?$/.test(detail.path || "") && detail.data?.id) {
        createdCycleId.current = detail.data.id;
      }
      if (writeMatches(stepRef.current?.practice, detail)) {
        // After the screen's own handling of the save (it may navigate back to the list).
        setTimeout(() => nextRef.current(), 0);
      }
    };
    window.addEventListener(APP_WRITE_EVENT, onWrite);
    return () => window.removeEventListener(APP_WRITE_EVENT, onWrite);
  }, []);

  // ------------------------------------------------------------ what the screens use
  const value = useMemo(() => {
    const statusOf = (t) => tourStatus(t, data);
    return {
      data,
      loadError,
      refresh,
      tours: TOURS,
      tour,
      steps,
      index,
      step,
      currentStep: step?.id || null,
      // The tour is moving to another screen: the balloon waits (no bridge flash).
      moving,
      view,
      viewOf,
      mode,
      onCurrentRoute,
      ended: ended ? TOUR_BY_ID[ended] : null,
      statusOf,
      stepsOf: (t) => stepsFor(t, isAdmin),
      // A tour you completed has new content (dot on "Tours" in the account menu).
      hasUpdates: Boolean(data) && TOURS.some((t) => statusOf(t) === TOUR_STATUS.updated),
      // Starts a tour from the first step (welcome: the platform one, maybe in "Learn by doing").
      start: (tourId = "platform", opts = {}) => {
        const first = stepsFor(TOUR_BY_ID[tourId], isAdmin)[0];
        if (!first) return;
        const extra = { welcome_seen: true };
        if (opts.mode) extra.mode = opts.mode;
        goTo(tourId, first.id, extra);
      },
      skipWelcome: () => save({ welcome_seen: true }),
      setMode: (m) => save({ mode: m }),
      // Returns to the step where it stopped (the saved tour).
      resume: () => {
        if (!tour || !steps.length) return;
        goTo(tour.id, steps[index].id);
      },
      goToStep: (stepId) => tour && goTo(tour.id, stepId),
      // Returns to the current step's screen (when the person left it).
      goToCurrent: () => {
        if (view?.route) navigate(view.route);
      },
      next,
      back: () => index > 0 && goTo(tour.id, steps[index - 1].id),
      // ✕ / Esc: closes and keeps the step for "Resume tour".
      close: () => save({ active: false }),
      // Last step: records the completion and shows the end card.
      finish,
      dismissEnd: () => setEnded(null),
    };
  }, [
    data,
    loadError,
    refresh,
    tour,
    steps,
    index,
    step,
    view,
    viewOf,
    mode,
    onCurrentRoute,
    ended,
    moving,
    isAdmin,
    goTo,
    save,
    navigate,
    next,
    finish,
  ]);

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  return useContext(OnboardingContext);
}
