import { Link, NavLink } from "react-router-dom";
import { NAV_ITEMS } from "../router/navigationItems";
import SoundToggle from "./SoundToggle";
import ThemeModeSwitch from "./ThemeModeSwitch";
import ActiveCycleBadge from "./ActiveCycleBadge";
import UserMenu from "./auth/UserMenu";

// Top bar (Stage 2). On mobile, navigation moves to the bottom bar
// (MobileTabBar); here stay the app name, the cycle ring, the sound and the
// light/dark switch.
export default function Topbar() {
  return (
    // The bottom line uses the theme color (same tone as the "New idea" button) and
    // connects to the open page's tab through a "pin" (see the NavLink below).
    <header className="topbar-dark sticky top-0 z-30 border-b-2 border-accent-600 bg-ui-page/95 backdrop-blur">
      {/* Login (1C): the user menu avatar joined the top bar; up to sm and at md the space
          is tight, so paddings and gaps shrink a little only at those sizes.
          From md up: a 1fr | auto | 1fr grid, which puts the tabs in the exact center of the
          top bar. To fit, the active cycle text (on the right) shortens first; only if
          not even the right-hand icons fit in their half (tablet) do the tabs shift
          slightly to the left, never overlapping. */}
      <div className="mx-auto flex w-full max-w-[1700px] items-center gap-1.5 px-3 py-2.5 sm:gap-3 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] lg:gap-x-6 lg:px-8">
        {/* min-w-0 + truncate: at 320px with "Extra large" text the name shrinks instead of pushing the top bar
            (in the grid, max-w-full does the same: the name shrinks before overrunning the tabs). */}
        <Link to="/dashboard" className="mr-auto min-w-0 md:mr-0 md:max-w-full md:justify-self-start">
          <h1 className="truncate text-[15px] font-semibold text-ui-text-primary">Bank of Ideas</h1>
        </Link>

        {/* gap-0.5 only at md: at 768px with "Extra large" text the top bar overflowed the screen by 4px. */}
        <nav aria-label="Main" data-tour="main-nav" className="hidden gap-0.5 self-stretch md:flex lg:gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className="group flex flex-col items-center focus-visible:outline-none"
            >
              {({ isActive }) => (
                <>
                  <span aria-hidden="true" className="flex-1" />
                  <span
                    className={`rounded-md px-2 py-1.5 text-sm font-medium transition-colors group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent-500 lg:px-3 ${
                      isActive
                        ? "bg-accent-600 text-white"
                        : "text-ui-text-secondary group-hover:bg-ui-surface-2 group-hover:text-ui-text-primary"
                    }`}
                  >
                    {item.label}
                  </span>
                  {/* Link between the open tab and the top bar line: a "neck" with the ends
                      curved, flaring smoothly into the tab (above) and into the line (below),
                      with no square corners. It spans the top bar padding (py-2.5) down to the line and overlaps
                      1px into the tab and the line so no gap is left. The SVG stretches in height
                      (preserveAspectRatio="none") because it changes with the text size. */}
                  <span aria-hidden="true" className="relative w-full flex-1">
                    {isActive && (
                      <span className="absolute -bottom-[calc(0.625rem_+_1px)] -top-px left-1/2 w-6 -translate-x-1/2">
                        <svg viewBox="0 0 24 12" preserveAspectRatio="none" className="block h-full w-full text-accent-600">
                          <path
                            fill="currentColor"
                            d="M0 0C6 0 9 2.5 9 6C9 9.5 6 12 0 12H24C18 12 15 9.5 15 6C15 2.5 18 0 24 0Z"
                          />
                        </svg>
                      </span>
                    )}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* md:min-w-[auto]: in the grid, the right column is never narrower than the icons
            (the active cycle text can shrink; see ActiveCycleBadge). */}
        <div className="flex min-w-0 items-center gap-1 sm:gap-2 md:min-w-[auto] md:justify-self-end">
          <ActiveCycleBadge />
          <SoundToggle />
          <ThemeModeSwitch />
          {/* As in the prototype: creating an idea is always at hand, in the top bar. */}
          <Link
            to="/ideas/new"
            data-tour="new-idea"
            className="inline-flex shrink-0 items-center rounded-md bg-accent-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-accent-700"
          >
            <span aria-hidden="true">+</span>
            {/* Text only from lg: at 768px the top bar can't fit nav + ring + sound + switch + text. */}
            <span className="sr-only lg:not-sr-only lg:ml-1">New idea</span>
          </Link>
          {/* Login (1C): name, "Profile" and "Sign out". */}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
