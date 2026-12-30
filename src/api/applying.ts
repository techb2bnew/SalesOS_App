import { SLOW_TIMEOUT_MS, request } from './client';

const HUB = '/opportunity-hub';

export type Tone = 'professional' | 'friendly' | 'concise';

export type Proposal = {
  id: string;
  opportunity_id: string;
  version: number;
  tone: string;
  body: string;
  /** False when the AI was down and a template was used. */
  ai_generated: boolean;
  status: 'draft' | 'final' | 'sent';
  created_at: string;
};

export type Resume = {
  id: string;
  name: string;
  filename: string;
  size: number;
  is_default: boolean;
  created_at: string;
};

export type Application = {
  id: string;
  opportunity_id: string;
  /** Only in the list of all applications. */
  opportunity_title: string | null;
  channel: 'email' | 'manual';
  to_email: string | null;
  subject: string | null;
  status: 'sent' | 'applied' | 'failed' | 'dry_run';
  error: string | null;
  created_by: string | null;
  created_at: string;
};

export type ApplyStatus = {
  smtp_configured: boolean;
  daily_cap: number;
  sent_last_24h: number;
  from: string;
};

export type EmailApplication = {
  to: string;
  subject: string;
  body: string;
  resume_id: string | null;
  proposal_id: string | null;
  /** True records a test and sends nothing. */
  dry_run: boolean;
};

export type PickedFile = { uri: string; name: string; type: string };

export const listProposals = (opportunityId: string) =>
  request<Proposal[]>(`${HUB}/opportunities/${opportunityId}/proposals`);

export const generateProposal = (opportunityId: string, tone: Tone) =>
  request<Proposal>(
    `${HUB}/opportunities/${opportunityId}/proposals/generate`,
    { method: 'POST', body: { tone }, timeoutMs: SLOW_TIMEOUT_MS },
  );

export const updateProposal = (
  id: string,
  body: Partial<Pick<Proposal, 'body' | 'status'>>,
) => request<Proposal>(`${HUB}/proposals/${id}`, { method: 'PATCH', body });

export const deleteProposal = (id: string) =>
  request<null>(`${HUB}/proposals/${id}`, { method: 'DELETE' });

export const getApplyStatus = () => request<ApplyStatus>(`${HUB}/apply/status`);

export const applyByEmail = (opportunityId: string, body: EmailApplication) =>
  request<Application>(`${HUB}/opportunities/${opportunityId}/apply/email`, {
    method: 'POST',
    body,
    timeoutMs: SLOW_TIMEOUT_MS,
  });

export const markApplied = (opportunityId: string) =>
  request<Application>(`${HUB}/opportunities/${opportunityId}/apply/manual`, {
    method: 'POST',
    body: { note: '' },
  });

export const listOpportunityApplications = (opportunityId: string) =>
  request<Application[]>(`${HUB}/opportunities/${opportunityId}/applications`);

export const listApplications = () =>
  request<Application[]>(`${HUB}/applications`, { params: { limit: 500 } });

export const listResumes = () => request<Resume[]>(`${HUB}/resumes`);

export function uploadResume(
  name: string,
  file: PickedFile,
  isDefault: boolean,
) {
  const form = new FormData();
  form.append('name', name);
  form.append('is_default', String(isDefault));
  // React Native reads the file from its uri.
  form.append('file', file as unknown as Blob);
  return request<Resume>(`${HUB}/resumes`, {
    method: 'POST',
    body: form,
    timeoutMs: SLOW_TIMEOUT_MS,
  });
}

export const makeDefaultResume = (id: string) =>
  request<Resume>(`${HUB}/resumes/${id}/default`, { method: 'POST' });

export const deleteResume = (id: string) =>
  request<null>(`${HUB}/resumes/${id}`, { method: 'DELETE' });

export const resumeDownloadPath = (id: string) =>
  `${HUB}/resumes/${id}/download`;
