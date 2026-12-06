import { NavLink } from "react-router-dom";
import { NAV_ITEMS } from "../router/navigationItems";

// Phone (below md): navigation in a fixed bar at the bottom, within thumb's reach.
export default function MobileTabBar() {
  return (
    <nav
      aria-label="Main"
      data-tour="main-nav"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ui-border bg-ui-surface px-1 pt-1 md:hidden"
      style={{ paddingBottom: "calc(0.25rem + env(safe-area-inset-bottom, 0px))" }}
    >
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] transition-colors ${
              isActive ? "font-semibold text-ui-accent" : "text-ui-text-muted hover:text-ui-text-primary"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <svg
                width="20"
                height="20"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth={isActive ? 1.8 : 1.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: item.icon }}
              />
              <span className="max-w-full truncate">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
