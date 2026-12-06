import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { onboardingApi } from "../services/onboarding";
import { STEP_META, routeMatches } from "../components/onboarding/tours";

// Guided tours (docs/tours-and-help/04-plan-and-execution.md §9): the platform one and a short one per area.
//
// - Any tour opens at any time (Settings → Tours, user menu);
//   it moves forward, back, jumps to any step and closes. Nothing depends on the data.
// - The backend stores: welcome seen, tour open, current tour and step.
// - The screen changes right away (local state) and saves afterwards; if saving fails,
//   the tour continues in this tab and re-reads from the server the next time the tab comes back.
// Mounted per account (key = user.id in MainLayout): another account, another state.

const OnboardingContext = createContext(null);

export function OnboardingProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  // Only the response of the newest save/read counts (quick clicks on Next).
  const requestSeq = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      const next = await onboardingApi.get();
      if (seq === requestSeq.current) setData(next);
    } catch {
      // No tour in this read; the app carries on as normal.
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

  const tours = data?.tours || {};
  const tourId = data?.current_tour || null;
  const steps = (tourId && tours[tourId]) || [];
  const currentStep = data?.active && steps.length ? data.current_step || steps[0] : null;
  const index = currentStep ? steps.indexOf(currentStep) : -1;

  // Goes to a step of a tour and to its screen (route null = stays where it is).
  // Only navigates if the step is on another screen: before, each step on the same page
  // pushed a history entry and the browser's "Back" seemed not to
  // work after the tour (review of 2026-12-06).
  const locationRef = useRef(location);
  locationRef.current = location;
  const goTo = useCallback(
    (tour, stepId, extra = {}) => {
      save({ ...extra, active: true, current_tour: tour, current_step: stepId });
      const route = STEP_META[stepId]?.route;
      if (route && !routeMatches(route, locationRef.current)) navigate(route);
    },
    [save, navigate]
  );

  const value = useMemo(
    () => ({
      data,
      tours,
      tourId,
      steps,
      currentStep,
      index,
      onCurrentRoute: currentStep ? routeMatches(STEP_META[currentStep]?.route, location) : false,
      // Starts a tour from the first step (welcome: the platform one).
      start: (tour = "platform") => tours[tour]?.length && goTo(tour, tours[tour][0], { welcome_seen: true }),
      skipWelcome: () => save({ welcome_seen: true }),
      // Returns to the step where it stopped (the saved tour).
      resume: () => {
        if (!data?.current_tour) return;
        const list = tours[data.current_tour] || [];
        const step = data.current_step || list[0];
        if (step) goTo(data.current_tour, step);
      },
      goToStep: (stepId) => tourId && goTo(tourId, stepId),
      // Returns to the current step's screen (when the person left it).
      goToCurrent: () => {
        const route = currentStep && STEP_META[currentStep]?.route;
        if (route) navigate(route);
      },
      next: () => index >= 0 && index < steps.length - 1 && goTo(tourId, steps[index + 1]),
      back: () => index > 0 && goTo(tourId, steps[index - 1]),
      // ✕ / Esc: closes and keeps the step for "Resume tour".
      close: () => save({ active: false }),
      // Last step: closes and clears (no half-finished tour).
      finish: () => save({ active: false, current_tour: null, current_step: null }),
    }),
    [data, tours, tourId, steps, currentStep, index, location, goTo, save, navigate]
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  return useContext(OnboardingContext);
}
