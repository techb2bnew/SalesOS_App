import { SLOW_TIMEOUT_MS, request } from './client';

const BASE = '/email-intel/drafts';
export const DRAFTS_PAGE = 30;

export type EmailDraft = {
  id: string;
  /** Null for an email that was not made from a Lead Engine company. */
  company_id: string | null;
  status: 'draft' | 'sent';
  company_name: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  priority: string | null;
  subject: string;
  body: string;
  created_at: string;
};

export type DraftPage = {
  items: EmailDraft[];
  total_count: number;
  offset: number;
};

export const listDrafts = (status: string, offset: number) =>
  request<DraftPage>(BASE, { params: { status, limit: DRAFTS_PAGE, offset } });

export const getDraft = (id: string) => request<EmailDraft>(`${BASE}/${id}`);

/** `empty` starts a blank email to the same contact. */
export const createCompanyDraft = (companyId: string, empty = false) =>
  request<EmailDraft>(BASE, {
    method: 'POST',
    body: { company_id: companyId, empty },
  });

export const createCustomDraft = (
  body: Partial<
    Pick<EmailDraft, 'email' | 'subject' | 'body' | 'company_name'>
  > = {},
) => request<EmailDraft>(`${BASE}/custom`, { method: 'POST', body });

export type DraftContent = { subject: string; body: string; email?: string };

export const updateDraft = (id: string, body: DraftContent) =>
  request<EmailDraft>(`${BASE}/${id}`, { method: 'PATCH', body });

export const deleteDraft = (id: string) =>
  request<unknown>(`${BASE}/${id}`, { method: 'DELETE' });

/** Sends a real email. The server saves the text first, even if this fails. */
export const sendDraft = (
  id: string,
  body: DraftContent & { include_meeting_link: boolean },
) =>
  request<EmailDraft>(`${BASE}/${id}/send`, {
    method: 'POST',
    body,
    timeoutMs: SLOW_TIMEOUT_MS,
  });
