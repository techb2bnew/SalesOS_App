import { request } from './client';

const BASE = '/api/v1/opportunities';
export const TENDERS_PAGE = 30;

type Envelope<T> = { data: T };

export type Tender = {
  id: string;
  solicitation_number: string;
  title: string;
  agency: string;
  /** 0 when unknown. */
  estimated_budget: number;
  tech_stack: string[];
  posted_date: string | null;
  /** Already formatted, or "N/A". */
  deadline_date: string;
  match_score: number;
  win_probability: string;
  recommendation: string;
  decision_reasoning: string;
  source_url: string | null;
};

export type TenderStats = {
  discovered_count: number;
  high_match_count: number;
  total_pipeline_value: number;
  /** The server counts the next 30 days, despite the name. */
  proposals_due_week: number;
};

export type TenderAlert = {
  id: string;
  title: string;
  message: string;
  /** "2026-12-23 11:20", in UTC. */
  created_at: string;
};

export const listTenders = (skip: number) =>
  request<Envelope<Tender[]>>(BASE, {
    params: { skip, limit: TENDERS_PAGE },
  }).then(result => result.data);

export const getTenderStats = () =>
  request<Envelope<TenderStats>>(`${BASE}/stats`).then(result => result.data);

export const listTenderAlerts = () =>
  request<Envelope<TenderAlert[]>>(`${BASE}/notifications`).then(
    result => result.data,
  );
