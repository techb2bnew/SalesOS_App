import type { PickedFile } from './applying';
import { SLOW_TIMEOUT_MS, request } from './client';

const BASE = '/lead-engine';
export const COMPANIES_PAGE = 25;

export type Company = {
  id: string;
  company_name: string | null;
  company_url: string;
  first_name: string | null;
  last_name: string | null;
  title: string | null;
  email: string | null;
  linkedin: string | null;
  industry: string | null;
  business_model: string | null;
  /** The next four are JSON text, written by the research workflow. */
  services: string | null;
  tech_stack: string | null;
  pain_points: string | null;
  recommended_services: string | null;
  match_score: number | null;
  priority: string | null;
  match_reasoning: string | null;
  ai_proposal: unknown;
  status: string;
  /** True once an email draft was made from this company. */
  send_to_draft: boolean;
  created_at: string;
};

export type CompanyPage = {
  items: Company[];
  total_count: number;
  offset: number;
};

export type Run = {
  id: string;
  status: 'in_progress' | 'completed' | 'failed';
  error: string | null;
  input: unknown;
  company_id: string | null;
  batch_id: string | null;
  started_at: string;
  completed_at: string | null;
  is_read: boolean;
};

export type Batch = {
  id: string;
  status: 'in_progress' | 'completed' | 'failed';
  error: string | null;
  total_companies: number;
  in_progress_count: number;
  completed_count: number;
  failed_count: number;
};

export const listCompanies = (search: string, offset: number) =>
  request<CompanyPage>(`${BASE}/companies`, {
    params: { search, limit: COMPANIES_PAGE, offset },
  });

export const getCompany = (id: string) =>
  request<Company>(`${BASE}/companies/${id}`);

export const startRun = (name: string, website: string) =>
  request<Run>(`${BASE}/runs/trigger`, {
    method: 'POST',
    body: { Company_list: [{ company_name: name, website_url: website }] },
  });

/** The user's own running search, or null. */
export const getActiveRun = () => request<Run | null>(`${BASE}/runs/active`);
export const getRun = (id: string) => request<Run>(`${BASE}/runs/${id}`);
export const cancelRun = (id: string) =>
  request<Run>(`${BASE}/runs/${id}/cancel`, { method: 'POST' });

export function uploadBatch(file: PickedFile) {
  const form = new FormData();
  form.append('file', file as unknown as Blob);
  return request<Batch>(`${BASE}/batches`, {
    method: 'POST',
    body: form,
    timeoutMs: SLOW_TIMEOUT_MS,
  });
}

export const getActiveBatch = () =>
  request<Batch | null>(`${BASE}/batches/active`);
export const getBatch = (id: string) => request<Batch>(`${BASE}/batches/${id}`);

/** The user's failed searches that they have not cleared. */
export const listFailedRuns = () =>
  request<{ items: Run[]; unread_count: number }>(`${BASE}/runs/notifications`);

export const updateFailedRun = (
  id: string,
  body: { is_read?: boolean; dismissed?: boolean },
) => request<Run>(`${BASE}/runs/${id}/notification`, { method: 'PATCH', body });

export const clearFailedRuns = () =>
  request<unknown>(`${BASE}/runs/notifications/dismiss-all`, {
    method: 'POST',
  });
