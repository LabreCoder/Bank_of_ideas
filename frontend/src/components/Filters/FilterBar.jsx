import { useState } from "react";
import { useTranslation } from "react-i18next";
import ActiveChips from "./ActiveChips";
import { FILTER_FIELD_CLASS, FILTER_PILL_CLASS, FILTER_PILL_OFF, FILTER_PILL_ON } from "./filterStyles";

function SearchIcon() {
  return (
    <svg
      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ui-text-muted"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

/**
 * Standard filters (Ideas, Planning, Cycles) — Stage 2, as in the prototype:
 * no box around them; compact pills (which wrap, never scroll
 * sideways) and a row with search + controls in small text.
 *
 * Props:
 * - tabs: { items: [{ value, label, count, icon? }], active, onChange(value), label? }
 * - search: { value, onChange(value), placeholder, label }
 * - children: extra page controls (selects, toggle, popover...)
 * - chips: [{ key, label, onRemove }] of the active filters
 * - activeCount: number of non-default filters (0 hides "Clear filters")
 * - onClear
 * - collapsible (UX review UX-56): on phones the extra controls fold behind one "Filters"
 *   button (with how many are on), so the list starts higher; from md up nothing changes.
 *   collapsedCount: how many of those folded filters are on.
 */
export default function FilterBar({
  tabs,
  search,
  children,
  chips = [],
  activeCount = 0,
  onClear,
  collapsible = false,
  collapsedCount = 0,
}) {
  const { t } = useTranslation();
  const [moreOpen, setMoreOpen] = useState(false);
  const showClear = activeCount > 0 && onClear;
  const showFooter = chips.length > 0 || showClear;

  return (
    <div className="mb-5 space-y-3">
      {tabs && (
        <div role="group" aria-label={tabs.label || t("ideas.filters.groupLabel")} className="flex flex-wrap gap-1.5">
          {tabs.items.map((tab) => {
            const isActive = tabs.active === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => tabs.onChange(tab.value)}
                className={`${FILTER_PILL_CLASS} ${isActive ? FILTER_PILL_ON : FILTER_PILL_OFF}`}
              >
                {tab.icon}
                {tab.label}
                {tab.count !== undefined && <span className="num text-ui-text-muted">{tab.count}</span>}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {search && (
          <div className="relative min-w-[180px] flex-1 sm:max-w-sm">
            <SearchIcon />
            <input
              type="search"
              aria-label={search.label || search.placeholder}
              placeholder={search.placeholder}
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              className={`w-full pl-8 ${FILTER_FIELD_CLASS}`}
            />
          </div>
        )}
        {collapsible && (
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={`md:hidden ${FILTER_PILL_CLASS} ${moreOpen || collapsedCount > 0 ? FILTER_PILL_ON : FILTER_PILL_OFF}`}
          >
            {t("ideas.filters.more")}
            {collapsedCount > 0 && <span className="num">{collapsedCount}</span>}
          </button>
        )}
        {collapsible ? (
          <div className={`${moreOpen ? "flex" : "hidden"} w-full flex-wrap items-center gap-2 md:flex md:w-auto`}>{children}</div>
        ) : (
          children
        )}
      </div>

      {showFooter && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ActiveChips chips={chips} />
          {showClear && (
            <button
              type="button"
              onClick={onClear}
              className="shrink-0 text-sm font-medium text-ui-text-muted transition-colors hover:text-ui-text-primary"
            >
              {t("ideas.filters.clear")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
