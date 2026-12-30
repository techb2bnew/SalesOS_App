import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  addLeadNote,
  createLead,
  getLead,
  listLeads,
  setInPipeline,
  setLeadStatus,
  type Lead,
} from '../api/leads';

export const LEADS = ['leads'];

const patchLead = (client: QueryClient, id: string, patch: Partial<Lead>) =>
  client.setQueryData<Lead[]>(LEADS, leads =>
    leads?.map(lead => (lead._id === id ? { ...lead, ...patch } : lead)),
  );

export const useLeads = () => useQuery({ queryKey: LEADS, queryFn: listLeads });

export function useMoveLead(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (status: string) => setLeadStatus(id, status),
    onMutate: async status => {
      await client.cancelQueries({ queryKey: LEADS });
      const before = client
        .getQueryData<Lead[]>(LEADS)
        ?.find(lead => lead._id === id)?.status;
      patchLead(client, id, { status });
      return { before };
    },
    onError: (_error, _status, context) => {
      if (context?.before !== undefined) {
        patchLead(client, id, { status: context.before });
      }
    },
  });
}

export function useAddNote(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => addLeadNote(id, text),
    onSuccess: ({ notes }) => patchLead(client, id, { notes }),
  });
}

export function useRemoveLead(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => setInPipeline(id, false),
    onSuccess: () => {
      client.setQueryData<Lead[]>(LEADS, leads =>
        leads?.filter(lead => lead._id !== id),
      );
      // Its opportunity no longer shows as "In CRM".
      client.invalidateQueries({ queryKey: ['opportunity'] });
    },
  });
}

export function useCreateLead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createLead,
    onSuccess: () => client.invalidateQueries({ queryKey: LEADS }),
  });
}

const FINDER_LEAD = 'finder-lead';

export const useFinderLead = (id: string) =>
  useQuery({
    queryKey: [FINDER_LEAD, id],
    queryFn: () => getLead(id),
    // The reports are written in the background.
    refetchInterval: ({ state }) =>
      Object.values(state.data?.generation_status ?? {}).includes('running')
        ? 5000
        : false,
  });

/** For actions on a Lead Finder lead; reloads it and the CRM afterwards. */
export function useFinderAction<T>(id: string, action: () => Promise<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSettled: () => {
      client.invalidateQueries({ queryKey: LEADS });
      client.invalidateQueries({ queryKey: ['finder-leads'] });
      return client.invalidateQueries({ queryKey: [FINDER_LEAD, id] });
    },
  });
}
