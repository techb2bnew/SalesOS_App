import type { Filters } from '../opportunities/filters';
import { request } from './client';

const HUB = '/opportunity-hub';

export type SavedSearch = {
  id: string;
  name: string;
  params: Record<string, unknown>;
};

export const listSavedSearches = () =>
  request<SavedSearch[]>(`${HUB}/saved-searches`);

export const saveSearch = (name: string, params: Filters) =>
  request<SavedSearch>(`${HUB}/saved-searches`, {
    method: 'POST',
    body: { name, params },
  });

export const deleteSavedSearch = (id: string) =>
  request<null>(`${HUB}/saved-searches/${id}`, { method: 'DELETE' });

export type Source = {
  key: string;
  name: string | null;
  enabled: boolean;
  schedule_minutes: number;
  status: string;
  last_run_at: string | null;
  last_error: string | null;
  last_fetched: number | null;
};

export type SourceRun = {
  id: string;
  source: string;
  status: string;
  started_at: string;
  fetched: number | null;
  created: number | null;
  updated: number | null;
  /** Already known from another source. */
  merged: number | null;
  error: string | null;
};

export const listSources = () => request<Source[]>(`${HUB}/sources`);

export const listSourceRuns = () =>
  request<SourceRun[]>(`${HUB}/runs`, { params: { limit: 100 } });

export const updateSource = (
  key: string,
  body: { enabled?: boolean; schedule_minutes?: number },
) => request<Source>(`${HUB}/sources/${key}`, { method: 'PATCH', body });

export const runSource = (key: string) =>
  request<unknown>(`${HUB}/sources/${key}/run`, { method: 'POST' });
