import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { TOURS } from "../onboarding/tours";
import { TOUR_STATUS, tourForPath } from "../../utils/tours";
import { roleLabel } from "../../utils/labels";

const MENU_ITEM =
  "block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary";

// The TOUR_STATUS values stay in English as data (compared below); these are their words on screen.
const TOUR_STATUS_KEYS = {
  [TOUR_STATUS.notStarted]: "onboarding.tourStatus.notStarted",
  [TOUR_STATUS.inProgress]: "onboarding.tourStatus.inProgress",
  [TOUR_STATUS.done]: "onboarding.tourStatus.done",
  [TOUR_STATUS.updated]: "onboarding.tourStatus.updated",
};

function initials(name, email) {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

// User menu in the top bar (UC-05, UC-10): name, email, "Profile" and "Sign out".
// It stays in the top bar at every screen size; on mobile the bottom bar
// still holds only the 5 modules.
export default function UserMenu() {
  const { t } = useTranslation();
  const { user, isAdmin, signOut } = useAuth();
  const onboarding = useOnboarding();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [signOutError, setSignOutError] = useState(null);
  // "All tours" opens the list right inside the menu (no detour through Settings, U-6).
  const [toursOpen, setToursOpen] = useState(false);
  const toursListId = useId();
  const menuId = useId();
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) {
        setOpen(false);
        setToursOpen(false);
      }
    };
    const onKey = (e) => {
      // Esc closes and returns focus to the button (before, focus went to <body>).
      if (e.key === "Escape") {
        setOpen(false);
        if (wrapperRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  const tourData = onboarding?.data;
  const pausedTour = tourData && !tourData.active && onboarding.tour ? onboarding.tour : null;
  const pausedSteps = pausedTour ? onboarding.steps : [];
  const pausedPosition = pausedTour ? onboarding.index + 1 : 0;
  const pageTour = tourForPath(TOURS, location.pathname);
  const hasUpdates = Boolean(onboarding?.hasUpdates);
  const closeMenu = () => {
    setOpen(false);
    setToursOpen(false);
  };
  const startTour = (id) => {
    closeMenu();
    onboarding.start(id);
  };

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await signOut();
    } catch {
      // The session is still valid on the server: don't pretend it signed out.
      setSignOutError(t("layout.userMenu.signOutError"));
      return;
    }
    setOpen(false);
    navigate("/login", { replace: true, state: { signedOut: true } });
  };

  return (
    <div ref={wrapperRef} className="relative shrink-0" data-tour="user-menu">
      {/* "Disclosure" pattern (a button that shows/hides the list): role="menu"
          would promise arrow-key navigation, which this menu doesn't have (review 2026-12-06). */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={t(hasUpdates ? "layout.userMenu.buttonUpdated" : "layout.userMenu.button", { name: user.name || user.email })}
        className="relative flex h-7 w-7 items-center justify-center rounded-full border sm:h-8 sm:w-8 border-ui-border bg-ui-surface-2 text-xs font-semibold text-ui-text-primary transition-colors hover:border-accent-600"
      >
        {initials(user.name, user.email)}
        {hasUpdates && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-ui-page bg-accent-600" />
        )}
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-40 mt-2 w-60 max-h-[calc(100vh-5rem)] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border border-ui-border bg-ui-surface p-1 shadow-lg"
        >
          <div className="border-b border-ui-border px-3 py-2">
            <p className="truncate text-sm font-medium text-ui-text-primary">{user.name}</p>
            <p className="truncate text-xs text-ui-text-muted">{user.email}</p>
            <p className="mt-0.5 text-xs text-ui-text-muted">{roleLabel(isAdmin ? "admin" : "member")}</p>
          </div>
          <Link
            to="/settings?tab=profile"
            onClick={() => setOpen(false)}
            className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
          >
            {t("layout.userMenu.profile")}
          </Link>
          {isAdmin && (
            <Link
              to="/settings?tab=people"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
            >
              {t("layout.userMenu.users")}
            </Link>
          )}
          {/* Tours (docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2, U-6): every tour
              starts right here. "Resume tour" returns to the step where the person closed it; "Tour
              of this page" opens the current area's tour; "All tours" unfolds the list in the menu
              (before, it went to Settings → Tours and the person had to pick the tour again). */}
          {onboarding?.data && (
            <div className="border-t border-ui-border pt-1 mt-1">
              {pausedTour && (
                <button type="button" onClick={() => { closeMenu(); onboarding.resume(); }} className={MENU_ITEM}>
                  {t("layout.userMenu.resumeTour")}
                  <span className="ml-1 text-xs text-ui-text-muted">
                    {t("layout.userMenu.resumeTourDetail", { tour: pausedTour.title, step: pausedPosition, total: pausedSteps.length })}
                  </span>
                </button>
              )}
              {pageTour && (
                <button type="button" onClick={() => startTour(pageTour.id)} className={MENU_ITEM}>
                  {t("layout.userMenu.pageTour")}
                  <span className="ml-1 text-xs text-ui-text-muted">({pageTour.title})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setToursOpen((v) => !v)}
                aria-expanded={toursOpen}
                aria-controls={toursListId}
                className={`${MENU_ITEM} flex items-center justify-between gap-2`}
              >
                <span className="flex items-center gap-2">
                  {t("layout.userMenu.allTours")}
                  {hasUpdates && (
                    <span className="rounded-full bg-accent-600 px-1.5 text-[10px] font-semibold leading-4 text-white">
                      {t("onboarding.tourStatus.updated")}
                    </span>
                  )}
                </span>
                {/* UX review (UX-30): the same chevron as the other disclosures (it was a "▸"). */}
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                  className={`transition-transform motion-reduce:transition-none ${toursOpen ? "rotate-180" : ""}`}
                >
                  <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {toursOpen && (
                <ul id={toursListId} className="mb-1 ml-3 border-l border-ui-border pl-1">
                  {TOURS.filter((tour) => onboarding.stepsOf(tour).length > 0).map((tour) => {
                    const status = onboarding.statusOf(tour);
                    // UX review (UX-33): the same actions and words as Settings → Tours. A tour closed
                    // midway resumes (it used to restart without warning); a done one says "Start over".
                    const isCurrent = tourData?.current_tour === tour.id;
                    const paused = isCurrent && !tourData?.active;
                    const action = paused
                      ? t("settings.tours.resume")
                      : isCurrent || status === TOUR_STATUS.done
                        ? t("settings.tours.startOver")
                        : t("settings.tours.start");
                    const run = () => {
                      if (paused) {
                        closeMenu();
                        onboarding.resume();
                      } else startTour(tour.id);
                    };
                    return (
                      <li key={tour.id}>
                        <button type="button" onClick={run} className={`${MENU_ITEM} flex items-center justify-between gap-2`}>
                          <span className="min-w-0 truncate">{tour.title}</span>
                          <span className="shrink-0 text-xs">
                            <span className={status === TOUR_STATUS.updated ? "font-semibold text-accent-600" : "text-ui-text-muted"}>
                              {TOUR_STATUS_KEYS[status] ? t(TOUR_STATUS_KEYS[status]) : status}
                            </span>
                            <span className="text-ui-text-muted"> · {action}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {/* UX-33: which way the tours run, so it doesn't come as a surprise. */}
                  <li className="px-3 py-1 text-xs text-ui-text-muted">
                    {t("settings.tours.learnByDoing")}:{" "}
                    {onboarding.mode === "practice" ? t("layout.userMenu.on") : t("layout.userMenu.off")}
                  </li>
                  <li>
                    <Link to="/settings?tab=tours" onClick={closeMenu} className={`${MENU_ITEM} text-xs`}>
                      {t("layout.userMenu.manageTours")}
                    </Link>
                  </li>
                </ul>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
          >
            {t("layout.userMenu.signOut")}
          </button>
          {signOutError && (
            <p role="alert" className="px-3 pb-2 pt-1 text-xs text-status-red-fg">
              {signOutError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
