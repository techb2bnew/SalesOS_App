import type { Filters } from '../opportunities/filters';
import { toParams } from '../opportunities/filters';
import { SLOW_TIMEOUT_MS, request } from './client';

export type OpportunityStatus =
  | 'new'
  | 'saved'
  | 'in_progress'
  | 'closed'
  | 'irrelevant';

export type ScoreDetail = {
  fit?: number;
  budget?: number;
  work_mode?: number;
  type?: number;
  risk?: number;
  freshness?: number;
  keywords?: string[];
  risk_flags?: string[];
};

export type Classification = {
  recommend: 'apply' | 'maybe' | 'skip';
  fit: number;
  category: string;
  apply_method: string;
  apply_emails: string[];
  reason: string;
  /** False when the AI was down and simple rules answered instead. */
  ai_used: boolean;
};

export type Requirements = {
  summary: string;
  deliverables: string[];
  tech_stack: string[];
  timeline: string[];
  red_flags: string[];
  questions_to_ask: string[];
  ai_used: boolean;
};

export type Opportunity = {
  id: string;
  type: string;
  title: string;
  company: string | null;
  country: string | null;
  location: string | null;
  work_mode: string | null;
  budget_min: number | null;
  budget_max: number | null;
  currency: string | null;
  budget_type: string | null;
  skills: string[];
  posted_at: string | null;
  deadline_at: string | null;
  status: OpportunityStatus;
  url: string | null;
  primary_source: string;
  sources: { source: string; url: string | null }[];
  first_seen_at: string;
  last_seen_at: string;
  score: number | null;
  hot: boolean;
  crm_lead_id: string | null;
  /** Holds only the parts that someone has asked the AI for. */
  analysis:
    | (Partial<Requirements> & { classification?: Classification })
    | null;
  score_detail: ScoreDetail | null;
  tags: string[];
  assigned_to: string | null;
  /** Cut to 400 characters in lists, complete on the detail call. */
  description: string;
  /** Only on the detail call. */
  notes?: string | null;
};

export type OpportunityPage = {
  total: number;
  limit: number;
  offset: number;
  items: Opportunity[];
};

export type Facets = {
  total: number;
  modes: Record<string, number>;
  types: Record<string, number>;
  sources: Record<string, number>;
  countries: Record<string, number>;
};

export type OpportunityUpdate = Partial<{
  status: OpportunityStatus;
  notes: string;
  tags: string[];
  assigned_to: string;
}>;

const BASE = '/opportunity-hub/opportunities';
export const PAGE_SIZE = 25;

export const listOpportunities = (filters: Filters, offset: number) =>
  request<OpportunityPage>(BASE, {
    params: { ...toParams(filters), limit: PAGE_SIZE, offset },
  });

export const getFacets = (field: string) =>
  request<Facets>(`${BASE}/facets`, { params: { field } });

export const getOpportunity = (id: string) =>
  request<Opportunity>(`${BASE}/${id}`);

export const updateOpportunity = (id: string, body: OpportunityUpdate) =>
  request<Opportunity>(`${BASE}/${id}`, { method: 'PATCH', body });

export const classifyOpportunity = (id: string) =>
  request<Classification>(`${BASE}/${id}/classify`, {
    method: 'POST',
    timeoutMs: SLOW_TIMEOUT_MS,
  });

export const convertToLead = (id: string) =>
  request<{ lead_id: string; created: boolean }>(
    `${BASE}/${id}/convert-to-lead`,
    { method: 'POST' },
  );

export const analyzeOpportunity = (id: string) =>
  request<Requirements>(`${BASE}/${id}/analyze`, {
    method: 'POST',
    timeoutMs: SLOW_TIMEOUT_MS,
  });
