// Filter logic shared by Ideas and Planning. In Planning the filter
// is applied to `planning.idea`, which exposes the same fields (name,
// category, owner, is_active).

export const DEFAULT_IDEA_FILTERS = {
  name: "",
  categoryId: "",
  ownerId: "",
  active: "true", // "true" = active only ("Show inactive" toggle off) | "" = all
};

export function matchesIdeaFilters(idea, filters) {
  const name = filters.name.trim().toLowerCase();
  if (name && !idea.name?.toLowerCase().includes(name)) return false;
  if (filters.categoryId && idea.category?.id !== Number(filters.categoryId)) return false;
  if (filters.ownerId && idea.owner?.id !== Number(filters.ownerId)) return false;
  if (filters.active === "true" && !idea.is_active) return false;
  return true;
}

// Counts how many filters differ from the default (active only, no search/category/owner).
export function countActiveIdeaFilters(filters, defaults = DEFAULT_IDEA_FILTERS) {
  return Object.keys(DEFAULT_IDEA_FILTERS).filter((key) => {
    const value = typeof filters[key] === "string" ? filters[key].trim() : filters[key];
    return value !== defaults[key];
  }).length;
}
