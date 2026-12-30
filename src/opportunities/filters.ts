import type { OpportunityStatus } from '../api/opportunities';
import type { Params } from '../api/client';

export type Filters = {
  q: string;
  field: 'relevant' | 'tech' | 'design' | 'all';
  sort: 'score' | 'newest' | 'budget' | 'deadline';
  types: string[];
  sources: string[];
  country: string;
  skill: string;
  workMode: 'any' | 'remote' | 'hybrid' | 'onsite';
  budgetMin: string;
  budgetMax: string;
  currency: string;
  posted: 'any' | '24h' | '3d' | '7d' | '30d';
  /** "active" is everything except not relevant, the backend's default. */
  status: 'active' | OpportunityStatus;
  minScore: number;
};

export const DEFAULT_FILTERS: Filters = {
  q: '',
  field: 'relevant',
  sort: 'score',
  types: [],
  sources: [],
  country: '',
  skill: '',
  workMode: 'any',
  budgetMin: '',
  budgetMax: '',
  currency: '',
  posted: 'any',
  status: 'active',
  minScore: 0,
};

const POSTED_HOURS: Record<Filters['posted'], number | null> = {
  any: null,
  '24h': 24,
  '3d': 72,
  '7d': 168,
  '30d': 720,
};

const toNumber = (value: string) => {
  const number = Number(value.trim());
  return value.trim() === '' || Number.isNaN(number) ? undefined : number;
};

export function toParams(filters: Filters, now = Date.now()): Params {
  const hours = POSTED_HOURS[filters.posted];
  return {
    q: filters.q.trim(),
    field: filters.field,
    sort: filters.sort,
    type: filters.types,
    source: filters.sources,
    country: filters.country,
    skill: filters.skill.trim(),
    work_mode: filters.workMode === 'any' ? undefined : filters.workMode,
    budget_min: toNumber(filters.budgetMin),
    budget_max: toNumber(filters.budgetMax),
    currency: filters.currency,
    posted_after: hours
      ? new Date(now - hours * 3600 * 1000).toISOString()
      : undefined,
    status: filters.status === 'active' ? undefined : filters.status,
    min_score: filters.minScore || undefined,
  };
}

/** Filters set on the Filters screen. Search and sort are not counted. */
export function countActive(filters: Filters) {
  return (
    filters.types.length +
    filters.sources.length +
    [
      filters.field !== 'relevant',
      filters.country,
      filters.skill.trim(),
      filters.workMode !== 'any',
      filters.budgetMin.trim(),
      filters.budgetMax.trim(),
      filters.currency,
      filters.posted !== 'any',
      filters.status !== 'active',
      filters.minScore,
    ].filter(Boolean).length
  );
}

/** Whether an item still belongs in a list after its status changed. */
export const matchesStatus = (
  filters: Pick<Filters, 'status'>,
  status: OpportunityStatus,
) =>
  filters.status === 'active'
    ? status !== 'irrelevant'
    : status === filters.status;

/** The website saves the same names, but keep only values that fit. */
export function filtersFromSaved(params: Record<string, unknown>): Filters {
  const known = Object.entries(DEFAULT_FILTERS).map(([key, fallback]) => {
    const value = params[key];
    const fits =
      typeof value === typeof fallback &&
      Array.isArray(value) === Array.isArray(fallback) &&
      value !== null;
    return [key, fits ? value : fallback];
  });
  return Object.fromEntries(known);
}
