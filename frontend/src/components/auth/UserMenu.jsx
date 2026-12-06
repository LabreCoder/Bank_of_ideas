import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOnboarding } from "../../context/OnboardingContext";
import { TOUR_BY_ID, tourForPath } from "../onboarding/tours";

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
  const menuId = useId();
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) setOpen(false);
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
  const pausedTour = tourData && !tourData.active && tourData.current_tour ? TOUR_BY_ID[tourData.current_tour] : null;
  const pausedSteps = pausedTour ? tourData.tours?.[pausedTour.id] || [] : [];
  const pausedPosition = pausedTour ? Math.max(pausedSteps.indexOf(tourData.current_step), 0) + 1 : 0;
  const pageTour = tourForPath(location.pathname);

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
        aria-label={`Account menu for ${user.name || user.email}`}
        className="flex h-7 w-7 items-center justify-center rounded-full border sm:h-8 sm:w-8 border-ui-border bg-ui-surface-2 text-xs font-semibold text-ui-text-primary transition-colors hover:border-accent-600"
      >
        {initials(user.name, user.email)}
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-40 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-ui-border bg-ui-surface p-1 shadow-lg"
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
          {/* Tours (docs/tours-and-help/04-plan-and-execution.md §9): always available.
              "Resume tour" returns to the step where the person closed it; "Tour of this page"
              opens the tour for the current area; "All tours" goes to Settings → Tours. */}
          {onboarding?.data && (
            <>
              {pausedTour && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onboarding.resume();
                  }}
                  className="block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
                >
                  Resume tour
                  <span className="ml-1 text-xs text-ui-text-muted">
                    ({pausedTour.title} · step {pausedPosition} of {pausedSteps.length})
                  </span>
                </button>
              )}
              {pageTour && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onboarding.start(pageTour.id);
                  }}
                  className="block w-full rounded-md px-3 py-2 text-left text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
                >
                  Tour of this page
                  <span className="ml-1 text-xs text-ui-text-muted">({pageTour.title})</span>
                </button>
              )}
              <Link
                to="/settings?tab=tours"
                onClick={() => setOpen(false)}
                className="block rounded-md px-3 py-2 text-sm text-ui-text-secondary hover:bg-ui-surface-2 hover:text-ui-text-primary"
              >
                All tours
              </Link>
            </>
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
