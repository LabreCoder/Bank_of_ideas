import { useTranslation } from "react-i18next";
import FilterBar from "./FilterBar";
import FilterSelect from "./FilterSelect";
import ToggleSwitch from "./ToggleSwitch";

/**
 * Idea filters shared by Ideas and Planning: tabs, name, category,
 * owner and "Show inactive". Receives the state from the useIdeaFilters hook.
 */
export default function IdeaFilterBar({
  tabs,
  categories = [],
  owners = [],
  filters,
  onChange,
  onClear,
  activeCount,
  searchPlaceholder,
  // Chips the page adds (e.g. Planning's cycle filter, UX review UX-23), shown with the others.
  extraChips = [],
}) {
  const { t } = useTranslation();
  const categoryOptions = [
    { value: "", label: t("ideas.filters.category") },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];
  const ownerOptions = [
    { value: "", label: t("ideas.filters.owner") },
    ...owners.map((o) => ({ value: String(o.id), label: o.name })),
  ];

  const chips = [];
  const category = categories.find((c) => String(c.id) === filters.categoryId);
  if (category) {
    chips.push({
      key: "category",
      label: category.name,
      onRemove: () => onChange("categoryId", ""),
    });
  }
  const owner = owners.find((o) => String(o.id) === filters.ownerId);
  if (owner) {
    chips.push({
      key: "owner",
      label: owner.name,
      onRemove: () => onChange("ownerId", ""),
    });
  }

  chips.push(...extraChips);

  return (
    <FilterBar
      tabs={tabs}
      search={{
        value: filters.name,
        onChange: (value) => onChange("name", value),
        placeholder: searchPlaceholder ?? t("ideas.filters.searchPlaceholder"),
      }}
      chips={chips}
      activeCount={activeCount}
      onClear={onClear}
      // UX-56: on phones category, owner and "Show archived" fold behind "Filters".
      collapsible
      collapsedCount={(filters.categoryId ? 1 : 0) + (filters.ownerId ? 1 : 0) + (filters.active !== "true" ? 1 : 0)}
    >
      <FilterSelect
        label={t("ideas.filters.category")}
        value={filters.categoryId}
        onChange={(value) => onChange("categoryId", value)}
        options={categoryOptions}
      />
      <FilterSelect
        label={t("ideas.filters.owner")}
        value={filters.ownerId}
        onChange={(value) => onChange("ownerId", value)}
        options={ownerOptions}
      />
      <ToggleSwitch
        checked={filters.active !== "true"}
        onChange={(show) => onChange("active", show ? "" : "true")}
        label={t("ideas.filters.showInactive")}
      />
    </FilterBar>
  );
}
