import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import * as api from '../api/applying';
import {
  analyzeOpportunity,
  classifyOpportunity,
  convertToLead,
  type Opportunity,
} from '../api/opportunities';
import { LEADS } from '../crm/hooks';
import { DETAIL, reloadOpportunity } from '../opportunities/hooks';

const APPLICATIONS = 'applications';
const APPLY_STATUS = ['apply-status'];
const RESUMES = ['resumes'];
const proposalsKey = (id: string) => ['proposals', id];

export function useClassify(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => classifyOpportunity(id),
    onSuccess: classification =>
      client.setQueryData<Opportunity>(
        [DETAIL, id],
        opp => opp && { ...opp, analysis: { ...opp.analysis, classification } },
      ),
  });
}

export function useAnalyze(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => analyzeOpportunity(id),
    onSuccess: requirements =>
      client.setQueryData<Opportunity>(
        [DETAIL, id],
        opp =>
          opp && { ...opp, analysis: { ...opp.analysis, ...requirements } },
      ),
  });
}

export function useConvertToLead(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => convertToLead(id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: LEADS });
      return reloadOpportunity(client, id);
    },
  });
}

export const useProposals = (id: string) =>
  useQuery({
    queryKey: proposalsKey(id),
    queryFn: () => api.listProposals(id),
  });

export function useGenerateProposal(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (tone: api.Tone) => api.generateProposal(id, tone),
    onSuccess: created => {
      client.setQueryData<api.Proposal[]>(proposalsKey(id), (list = []) => [
        created,
        ...list,
      ]);
      // A first draft moves a new opportunity to "In progress".
      return reloadOpportunity(client, id);
    },
  });
}

export function useUpdateProposal(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      proposalId,
      ...body
    }: {
      proposalId: string;
      body?: string;
      status?: api.Proposal['status'];
    }) => api.updateProposal(proposalId, body),
    onSuccess: updated =>
      client.setQueryData<api.Proposal[]>(proposalsKey(id), list =>
        list?.map(item => (item.id === updated.id ? updated : item)),
      ),
  });
}

export function useDeleteProposal(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.deleteProposal,
    onSuccess: (_result, proposalId) =>
      client.setQueryData<api.Proposal[]>(proposalsKey(id), list =>
        list?.filter(item => item.id !== proposalId),
      ),
  });
}

export const useApplyStatus = () =>
  useQuery({ queryKey: APPLY_STATUS, queryFn: api.getApplyStatus });

export const useOpportunityApplications = (id: string) =>
  useQuery({
    queryKey: [APPLICATIONS, id],
    queryFn: () => api.listOpportunityApplications(id),
  });

export const useApplications = () =>
  useQuery({ queryKey: [APPLICATIONS], queryFn: api.listApplications });

/** Also after an error: a failed or timed out email can still be recorded. */
const afterApply = (client: QueryClient, id: string) => {
  client.invalidateQueries({ queryKey: [APPLICATIONS] });
  client.invalidateQueries({ queryKey: APPLY_STATUS });
  client.invalidateQueries({ queryKey: proposalsKey(id) });
  return reloadOpportunity(client, id);
};

export function useApplyByEmail(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: api.EmailApplication) => api.applyByEmail(id, body),
    onSettled: () => afterApply(client, id),
  });
}

export function useMarkApplied(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.markApplied(id),
    onSettled: () => afterApply(client, id),
  });
}

export const useResumes = () =>
  useQuery({ queryKey: RESUMES, queryFn: api.listResumes });

export function useUploadResume() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      file: api.PickedFile;
      isDefault: boolean;
    }) => api.uploadResume(input.name, input.file, input.isDefault),
    onSuccess: () => client.invalidateQueries({ queryKey: RESUMES }),
  });
}

export function useResumeAction(action: (id: string) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSettled: () => client.invalidateQueries({ queryKey: RESUMES }),
  });
}
