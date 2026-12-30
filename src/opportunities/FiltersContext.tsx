import React, { createContext, useContext, useMemo, useState } from 'react';
import { DEFAULT_FILTERS, type Filters } from './filters';

type Value = {
  filters: Filters;
  setFilters: React.Dispatch<React.SetStateAction<Filters>>;
  /** Also rewrites the search box, which otherwise keeps its own text. */
  replaceFilters: (filters: Filters) => void;
  /** Changes with every replaceFilters. */
  revision: number;
};

const FiltersContext = createContext<Value | null>(null);

/** Shared by the list and the Filters screen. */
export function FiltersProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [revision, setRevision] = useState(0);
  const value = useMemo(
    () => ({
      filters,
      setFilters,
      revision,
      replaceFilters: (next: Filters) => {
        setFilters(next);
        setRevision(current => current + 1);
      },
    }),
    [filters, revision],
  );
  return (
    <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>
  );
}

export function useFilters() {
  const value = useContext(FiltersContext);
  if (!value) {
    throw new Error('useFilters must be used inside FiltersProvider');
  }
  return value;
}
