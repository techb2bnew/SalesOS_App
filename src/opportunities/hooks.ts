import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  getFacets,
  getOpportunity,
  listOpportunities,
  updateOpportunity,
  type Opportunity,
  type OpportunityPage,
  type OpportunityUpdate,
} from '../api/opportunities';
import { matchesStatus, type Filters } from './filters';

type Pages = InfiniteData<OpportunityPage, number>;

const LIST = 'opportunities';
export const DETAIL = 'opportunity';
/** The new, high-scoring ones on Home and in Notifications. */
export const HOT = ['opportunities-hot'];

export function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/**
 * The next offset is how many items are loaded now. Items removed from the
 * list by a status change are gone from the server's list too, so counting
 * what is left keeps the two in step.
 */
export function nextOffset(last: OpportunityPage, pages: OpportunityPage[]) {
  const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
  return last.items.length > 0 && loaded < last.total ? loaded : undefined;
}

/** New jobs can shift pages and repeat an item, so keep the first of each. */
export function uniqueItems(pages: OpportunityPage[]) {
  const seen = new Set<string>();
  return pages
    .flatMap(page => page.items)
    .filter(item => !seen.has(item.id) && seen.add(item.id));
}

/** Puts a changed item into a loaded list, or removes it if it left. */
export function applyUpdate(
  data: Pages,
  updated: Opportunity,
  filters: Pick<Filters, 'status'>,
): Pages {
  const loaded = data.pages.some(page =>
    page.items.some(item => item.id === updated.id),
  );
  if (!loaded) {
    return data;
  }
  const stays = matchesStatus(filters, updated.status);
  return {
    ...data,
    pages: data.pages.map(page => ({
      ...page,
      total: stays ? page.total : Math.max(0, page.total - 1),
      items: stays
        ? page.items.map(item => (item.id === updated.id ? updated : item))
        : page.items.filter(item => item.id !== updated.id),
    })),
  };
}

export const useOpportunities = (filters: Filters) =>
  useInfiniteQuery({
    queryKey: [LIST, filters],
    queryFn: ({ pageParam }) => listOpportunities(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: nextOffset,
  });

export const useFacets = (field: string) =>
  useQuery({
    queryKey: ['facets', field],
    queryFn: () => getFacets(field),
    staleTime: 5 * 60 * 1000,
  });

export const useOpportunity = (id: string) =>
  useQuery({ queryKey: [DETAIL, id], queryFn: () => getOpportunity(id) });

/** Puts a fresh copy from the server into the detail and every loaded list. */
function storeOpportunity(client: QueryClient, updated: Opportunity) {
  client.setQueryData([DETAIL, updated.id], updated);
  client
    .getQueryCache()
    .findAll({ queryKey: [LIST] })
    .forEach(query => {
      const filters = query.queryKey[1] as Filters;
      client.setQueryData<Pages>(
        query.queryKey,
        data => data && applyUpdate(data, updated, filters),
      );
    });
  client.invalidateQueries({ queryKey: ['facets'] });
  client.invalidateQueries({ queryKey: HOT });
}

/** For actions that also change the opportunity's status or tags. */
export async function reloadOpportunity(client: QueryClient, id: string) {
  try {
    storeOpportunity(client, await getOpportunity(id));
  } catch {
    // The action itself worked, so only mark what is on screen as old.
    client.invalidateQueries({ queryKey: [DETAIL, id] });
  }
}

export function useUpdateOpportunity(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OpportunityUpdate) => updateOpportunity(id, body),
    onSuccess: updated => storeOpportunity(client, updated),
  });
}
