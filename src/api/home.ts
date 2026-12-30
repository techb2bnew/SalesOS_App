import { SLOW_TIMEOUT_MS, request } from './client';
import type { OpportunityPage } from './opportunities';

const HUB = '/opportunity-hub';

export type Summary = {
  days: number;
  totals: {
    relevant: number;
    new_in_period: number;
    hot_in_period: number;
    saved: number;
    in_progress: number;
    converted_to_lead: number;
    spam_hidden: number;
  };
  funnel: Record<string, number>;
  by_type: Record<string, number>;
  by_source: { source: string; count: number; hot: number }[];
  daily: { date: string; count: number }[];
};

export const getSummary = (days: number) =>
  request<Summary>(`${HUB}/analytics/summary`, { params: { days } });

/** New opportunities that score 70 or more, newest first. */
export const listHot = () =>
  request<OpportunityPage>(`${HUB}/opportunities`, {
    params: { min_score: 70, status: 'new', sort: 'newest', limit: 10 },
  });

/** Saved opportunities, the nearest deadline first. */
export const listSavedByDeadline = () =>
  request<OpportunityPage>(`${HUB}/opportunities`, {
    params: { status: 'saved', sort: 'deadline', limit: 100 },
  });

export const SOON_DAYS = 7;

export function closesSoon(deadline: string | null, now = Date.now()) {
  const left = deadline ? new Date(deadline).getTime() - now : NaN;
  return left >= 0 && left <= SOON_DAYS * 24 * 60 * 60 * 1000;
}

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export const askCopilot = (
  message: string,
  opportunityId: string | null,
  history: ChatMessage[],
) =>
  request<{ reply: string; ai_used: boolean }>(`${HUB}/copilot/chat`, {
    method: 'POST',
    body: { message, opportunity_id: opportunityId, history },
    timeoutMs: SLOW_TIMEOUT_MS,
  });
