import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { TOURS } from "../onboarding/tours";
import { TOUR_STATUS, tourForPath } from "../../utils/tours";

const MENU_ITEM =
  "block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary";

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
      setSignOutError("Couldn't sign out. Check your connection and try again.");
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
        aria-label={`Account menu for ${user.name || user.email}${hasUpdates ? " (a tour you took was updated)" : ""}`}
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
            <p className="mt-0.5 text-xs text-ui-text-muted">{isAdmin ? "Admin" : "Member"}</p>
          </div>
          <Link
            to="/settings?tab=profile"
            onClick={() => setOpen(false)}
            className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
          >
            Profile
          </Link>
          {isAdmin && (
            <Link
              to="/settings?tab=users"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
            >
              Users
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
                  Resume tour
                  <span className="ml-1 text-xs text-ui-text-muted">
                    ({pausedTour.title} · step {pausedPosition} of {pausedSteps.length})
                  </span>
                </button>
              )}
              {pageTour && (
                <button type="button" onClick={() => startTour(pageTour.id)} className={MENU_ITEM}>
                  Tour of this page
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
                  All tours
                  {hasUpdates && (
                    <span className="rounded-full bg-accent-600 px-1.5 text-[10px] font-semibold leading-4 text-white">
                      Updated
                    </span>
                  )}
                </span>
                <span aria-hidden="true" className={`text-xs transition-transform motion-reduce:transition-none ${toursOpen ? "rotate-90" : ""}`}>
                  ▸
                </span>
              </button>
              {toursOpen && (
                <ul id={toursListId} className="mb-1 ml-3 border-l border-ui-border pl-1">
                  {TOURS.filter((t) => onboarding.stepsOf(t).length > 0).map((t) => {
                    const status = onboarding.statusOf(t);
                    return (
                      <li key={t.id}>
                        <button type="button" onClick={() => startTour(t.id)} className={`${MENU_ITEM} flex items-center justify-between gap-2`}>
                          <span className="min-w-0 truncate">{t.title}</span>
                          <span
                            className={`shrink-0 text-xs ${
                              status === TOUR_STATUS.updated ? "font-semibold text-accent-600" : "text-ui-text-muted"
                            }`}
                          >
                            {status}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  <li>
                    <Link to="/settings?tab=tours" onClick={closeMenu} className={`${MENU_ITEM} text-xs`}>
                      Manage tours in Settings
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
            Sign out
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
