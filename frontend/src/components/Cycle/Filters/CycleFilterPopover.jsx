import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  DEADLINE_OPTIONS,
  SORT_OPTIONS,
} from "../../../utils/cycleFilters";
import { FILTER_FIELD_CLASS } from "../../Filters/filterStyles";
import { Card } from "../../ui";

const FIELD_CLASS = `w-full ${FILTER_FIELD_CLASS}`;
const LABEL_CLASS =
  "block text-xs font-semibold uppercase tracking-wide text-ui-text-muted mb-1";

export default function CycleFilterPopover({ filters, onChange, onClose, anchorRef }) {
  const { t } = useTranslation();
  const panelRef = useRef(null);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (anchorRef?.current?.contains(event.target)) return;
      onClose();
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, anchorRef]);

  return (
    <Card
      ref={panelRef}
      role="dialog"
      aria-label={t("cycles.filters.dialog")}
      className="absolute right-0 top-full z-20 mt-2 w-[min(92vw,22rem)] space-y-4 shadow-lg max-sm:fixed max-sm:inset-x-4 max-sm:top-20 max-sm:mt-0 max-sm:w-auto"
    >
      <div>
        <label htmlFor="cycle-filter-deadline" className={LABEL_CLASS}>
          {t("cycles.filters.deadline")}
        </label>
        <select
          id="cycle-filter-deadline"
          value={filters.deadline}
          onChange={(e) => onChange("deadline", e.target.value)}
          className={FIELD_CLASS}
        >
          {DEADLINE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.labelKey)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className={LABEL_CLASS}>{t("cycles.filters.period")}</span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="cycle-filter-from" className="sr-only">
              {t("cycles.filters.from")}
            </label>
            <input
              id="cycle-filter-from"
              type="date"
              value={filters.rangeFrom}
              max={filters.rangeTo || undefined}
              onChange={(e) => onChange("rangeFrom", e.target.value)}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="cycle-filter-to" className="sr-only">
              {t("cycles.filters.to")}
            </label>
            <input
              id="cycle-filter-to"
              type="date"
              value={filters.rangeTo}
              min={filters.rangeFrom || undefined}
              onChange={(e) => onChange("rangeTo", e.target.value)}
              className={FIELD_CLASS}
            />
          </div>
        </div>
        <p className="mt-1 text-xs text-ui-text-muted">
          {t("cycles.filters.periodHint")}
        </p>
      </div>

      <div>
        <label htmlFor="cycle-filter-idea" className={LABEL_CLASS}>
          {t("cycles.filters.idea")}
        </label>
        <input
          id="cycle-filter-idea"
          type="text"
          placeholder={t("cycles.filters.ideaPlaceholder")}
          value={filters.ideaQuery}
          onChange={(e) => onChange("ideaQuery", e.target.value)}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="cycle-filter-sort" className={LABEL_CLASS}>
          {t("cycles.filters.sortBy")}
        </label>
        <div className="flex gap-2">
          <select
            id="cycle-filter-sort"
            value={filters.sortBy}
            onChange={(e) => onChange("sortBy", e.target.value)}
            className={FIELD_CLASS}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.labelKey)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              onChange("sortDir", filters.sortDir === "asc" ? "desc" : "asc")
            }
            aria-label={
              filters.sortDir === "asc" ? t("cycles.filters.ascendingLabel") : t("cycles.filters.descendingLabel")
            }
            title={filters.sortDir === "asc" ? t("cycles.filters.ascending") : t("cycles.filters.descending")}
            className="shrink-0 rounded-md border border-ui-border bg-ui-surface px-3 text-sm text-ui-text-secondary hover:bg-ui-surface-2"
          >
            {filters.sortDir === "asc" ? "↑" : "↓"}
          </button>
        </div>
      </div>
    </Card>
  );
}
