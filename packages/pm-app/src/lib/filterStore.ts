import { create } from "zustand";
import { DEFAULT_SORT, EMPTY_FILTERS, type TaskFilters, type TaskSort } from "./filters";

// Per-scope task filters + sort, held in memory. Replaces the URL query-string
// state the web app previously used so the views work unchanged inside the
// desktop tab (which has no router). Scope key = subteam slug, or "__project__"
// for the unscoped project view (see scopeKey in nav.ts).

export interface ScopeFilterState {
  filters: TaskFilters;
  sort: TaskSort;
}

const DEFAULT_SCOPE: ScopeFilterState = { filters: EMPTY_FILTERS, sort: DEFAULT_SORT };

interface FilterStore {
  byScope: Record<string, ScopeFilterState>;
  set: (scope: string, next: ScopeFilterState) => void;
}

export const useFilterStore = create<FilterStore>((set) => ({
  byScope: {},
  set: (scope, next) =>
    set((s) => ({ byScope: { ...s.byScope, [scope]: next } })),
}));

export function useScopeFilters(scope: string): ScopeFilterState {
  return useFilterStore((s) => s.byScope[scope] ?? DEFAULT_SCOPE);
}
