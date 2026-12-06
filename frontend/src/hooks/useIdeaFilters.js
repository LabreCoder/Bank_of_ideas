import { useCallback, useRef, useState } from "react";
import { DEFAULT_IDEA_FILTERS, countActiveIdeaFilters } from "../utils/ideaFilters";

// `initial` overrides the page default (e.g. Ideas starts with { active: "true" }).
// Clearing the filters returns to that default, not to the global default.
// `start` is the initial state (e.g. coming from the URL) without changing the "Clear" default.
export function useIdeaFilters(initial = {}, start = {}) {
  const defaultsRef = useRef({ ...DEFAULT_IDEA_FILTERS, ...initial });
  const [filters, setFilters] = useState({ ...defaultsRef.current, ...start });

  const updateFilter = useCallback((field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }, []);

  const resetFilters = useCallback(() => setFilters(defaultsRef.current), []);

  const activeCount = countActiveIdeaFilters(filters, defaultsRef.current);

  return { filters, setFilters, updateFilter, resetFilters, activeCount };
}