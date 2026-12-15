import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import CycleFilterPopover from "./CycleFilterPopover";
import FilterBar from "../../Filters/FilterBar";
import { FILTER_BUTTON_CLASS } from "../../Filters/filterStyles";
import { formatMediumDate } from "../../../utils/dateFormat";
import {
  CYCLE_STATUSES,
  DEADLINE_OPTIONS,
  DEFAULT_CYCLE_FILTERS,
  SORT_OPTIONS,
  countActiveFilters,
} from "../../../utils/cycleFilters";
import { cycleStatusLabel } from "../../../utils/labels";

function buildChips(t, filters, onChange) {
  const chips = [];

  if (filters.deadline) {
    const option = DEADLINE_OPTIONS.find((o) => o.value === filters.deadline);
    chips.push({
      key: "deadline",
      label: option ? t(option.labelKey) : filters.deadline,
      onRemove: () => onChange("deadline", ""),
    });
  }

  if (filters.rangeFrom || filters.rangeTo) {
    chips.push({
      key: "period",
      // UX-39: the dates in the app's format ("Jan 01, 2026"), not the raw ISO value.
      label: `${filters.rangeFrom ? formatMediumDate(filters.rangeFrom) : "…"} – ${filters.rangeTo ? formatMediumDate(filters.rangeTo) : "…"}`,
      onRemove: () => {
        onChange("rangeFrom", "");
        onChange("rangeTo", "");
      },
    });
  }

  if (filters.ideaQuery.trim()) {
    chips.push({
      key: "idea",
      label: t("cycles.filters.chipIdea", { query: filters.ideaQuery.trim() }),
      onRemove: () => onChange("ideaQuery", ""),
    });
  }

  if (
    filters.sortBy !== DEFAULT_CYCLE_FILTERS.sortBy ||
    filters.sortDir !== DEFAULT_CYCLE_FILTERS.sortDir
  ) {
    const option = SORT_OPTIONS.find((o) => o.value === filters.sortBy);
    chips.push({
      key: "sort",
      label: t("cycles.filters.chipSort", {
        field: option ? t(option.labelKey) : filters.sortBy,
        arrow: filters.sortDir === "desc" ? "\u2193" : "\u2191",
      }),
      onRemove: () => {
        onChange("sortBy", DEFAULT_CYCLE_FILTERS.sortBy);
        onChange("sortDir", DEFAULT_CYCLE_FILTERS.sortDir);
      },
    });
  }

  return chips;
}

export default function CycleFilterBar({ cycles, filters, onChange, onReset }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef(null);
  const closePopover = useCallback(() => setIsOpen(false), []);

  const activeCount = countActiveFilters(filters);
  // The button badge excludes the search, which is already visible in the bar.
  const popoverCount = activeCount - (filters.search.trim() ? 1 : 0);

  const tabItems = [
    { value: "All", label: t("cycles.filters.all"), count: cycles.length },
    ...CYCLE_STATUSES.map((status) => ({
      value: status,
      label: cycleStatusLabel(status),
      count: cycles.filter((c) => c.status === status).length,
    })),
  ];

  return (
    <FilterBar
      tabs={{
        items: tabItems,
        active: filters.statuses[0] ?? "All",
        onChange: (value) => onChange("statuses", value === "All" ? [] : [value]),
      }}
      search={{
        value: filters.search,
        onChange: (value) => onChange("search", value),
        placeholder: t("cycles.filters.search"),
      }}
      chips={buildChips(t, filters, onChange)}
      activeCount={activeCount}
      onClear={onReset}
    >
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={FILTER_BUTTON_CLASS}
        >
          {t("cycles.filters.button")}
          {popoverCount > 0 && (
            <span className="rounded-full bg-accent-600 px-1.5 text-xs text-white">
              {popoverCount}
            </span>
          )}
        </button>

        {isOpen && (
          <CycleFilterPopover
            filters={filters}
            onChange={onChange}
            onClose={closePopover}
            anchorRef={buttonRef}
          />
        )}
      </div>
    </FilterBar>
  );
}
