import { SLOW_TIMEOUT_MS, request } from './client';

const BASE = '/leads-finder/leads';

type Audit = { score: number; [check: string]: unknown };

export type WebsiteReport = {
  seo_audit?: Audit | null;
  performance_audit?: Audit | null;
  trust_analysis?: Audit | null;
  conversion_audit?: Audit | null;
  branding_analysis?: Audit | null;
  executive_summary?: {
    business_overview?: string;
    strengths?: string[];
    weaknesses?: string[];
    quick_wins?: string[];
    priority_fixes?: string[];
  } | null;
  missing_pages?: string[];
  seo_issues?: string[];
  tech_stack?: string[];
  recommendations?: {
    improvement: string;
    impact?: string;
    estimated_increase?: string;
  }[];
  analyzed_at?: string | null;
};

export type CompetitorReport = {
  comparison_date: string;
  competitors: {
    name: string;
    rating: number;
    reviews_count: number;
    distance_km: number;
  }[];
  averages: { rating: number; reviews_count: number };
  summary?: {
    strengths?: string[];
    weaknesses?: string[];
    competitive_disadvantages?: string[];
  };
  recommendations?: { quick_wins?: string[]; immediate_actions?: string[] };
  opportunity_score?: { reasoning?: string };
  sales_insights?: string[];
};

type SalesEmail = {
  subject: string;
  body: string;
  cta?: string;
  signature?: string;
};

export type SalesAgent = {
  email_sequence?: Partial<
    Record<
      'email_1' | 'follow_up_1' | 'follow_up_2' | 'final_follow_up',
      SalesEmail
    >
  > | null;
  linkedin?: Partial<
    Record<
      'connection_request' | 'first_message' | 'second_message' | 'follow_up',
      string
    >
  > | null;
  whatsapp?: Partial<
    Record<'opening' | 'follow_up' | 'reminder', string>
  > | null;
  call_script?: {
    opening?: string;
    discovery_questions?: string[];
    pain_points?: string[];
    competitor_talking_points?: string[];
    closing?: string;
    objection_handling?: { objection: string; response: string }[];
  } | null;
  crm_suggestions?: {
    temperature: string;
    priority: string;
    best_contact_time: string;
    best_outreach_channel: string;
    conversion_probability: number;
  } | null;
  conversation_history?: { role: string; content: string }[];
};

export type Lead = {
  _id: string;
  name: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  linkedin: string | null;
  owner_name: string | null;
  /** Starts with "hub:" or "manual_"; otherwise a Google Maps id. */
  place_id: string;
  business_type: string;
  /** Free text; see src/crm/stages.ts for the values the board uses. */
  status: string;
  added_to_crm: boolean;
  notes: string[];
  /** Oldest first. */
  proposals: { content?: string }[];
  rating: number | null;
  reviews_count: number | null;
  gap_labels: string[];
  website_intelligence?: WebsiteReport | null;
  competitor_analysis?: CompetitorReport | null;
  sales_agent?: SalesAgent | null;
  /** Each part is pending, running, completed or failed. */
  generation_status?: Partial<
    Record<'crawling' | 'competitor_analysis' | 'proposal' | 'emails', string>
  >;
};

export type NewLead = {
  /** The same value on a retry returns the first lead, not a second one. */
  place_id: string;
  name: string;
  address: string | null;
  email: string | null;
  phone: string | null;
};

/** The whole team pipeline; the server has no paging for it. */
export const listLeads = () => request<Lead[]>(`${BASE}/crm-pipeline`);

export const setLeadStatus = (id: string, status: string) =>
  request<{ message: string }>(`${BASE}/${id}/status`, {
    method: 'PATCH',
    params: { status },
  });

export const addLeadNote = (id: string, text: string) =>
  request<{ notes: string[] }>(`${BASE}/${id}/notes`, {
    method: 'POST',
    body: { text },
  });

const togglePipeline = (id: string) =>
  request<{ added_to_crm: boolean }>(`${BASE}/${id}/crm-pipeline`, {
    method: 'PATCH',
  });

/** The server only flips the flag, so undo it if a teammate was faster. */
export async function setInPipeline(id: string, wanted: boolean) {
  const result = await togglePipeline(id);
  if (result.added_to_crm !== wanted) {
    await togglePipeline(id);
  }
}

export const createLead = (lead: NewLead) =>
  request<Lead>(BASE, {
    method: 'POST',
    body: {
      ...lead,
      status: 'New',
      added_to_crm: true,
      // One lead without these breaks the pipeline for everyone.
      location: { lat: 0, lng: 0 },
      business_type: 'manual',
      city: 'manual',
    },
  });

export const FINDER_PAGE = 30;

/** One row of the Lead Finder list; the full lead comes from getLead. */
export type FinderLead = {
  id: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  industry: string | null;
  status: string | null;
  raw: { city?: string | null; rating?: number | null; added_to_crm?: boolean };
};

/** Paged, unlike the Lead Finder's own list, which returns every lead. */
export const listFinderLeads = (search: string, offset: number) =>
  request<{ items: FinderLead[]; total_count: number }>('/api/v1/leads', {
    params: { source: 'leads_finder', search, limit: FINDER_PAGE, offset },
  });

export const getLead = (id: string) => request<Lead>(`${BASE}/${id}`);

export const writeLeadProposal = (id: string) =>
  request<{ proposal: string }>(`${BASE}/${id}/generate-proposal`, {
    method: 'POST',
    timeoutMs: SLOW_TIMEOUT_MS,
  });

const SCANNER = '/leads-finder/scanner';

export type PlaceSuggestion = { description: string; place_id: string };
export type ScanInput = {
  business_type: string;
  city: string;
  radius: number;
  /** Searches the whole city and ignores the radius and the point. */
  deep_scan: boolean;
  lat?: number;
  lng?: number;
};

export const listIndustries = () =>
  request<{ industries: string[] }>(`${SCANNER}/industries`).then(
    result => result.industries,
  );

export const suggestPlaces = (query: string) =>
  request<{ suggestions: PlaceSuggestion[] }>(
    `${SCANNER}/location-suggestions`,
    { params: { query } },
  ).then(result => result.suggestions);

export const locatePlace = (placeId: string) =>
  request<{ lat: number | null; lng: number | null }>(
    `${SCANNER}/location-details`,
    { params: { place_id: placeId } },
  );

/** Returns what it found; the server saves the leads after answering. */
export const scanLeads = (input: ScanInput) =>
  request<{ leads: Pick<Lead, '_id' | 'name' | 'address'>[] }>(
    `${SCANNER}/scan`,
    { params: input, timeoutMs: 180000 },
  ).then(result => result.leads);

export const deleteLead = (id: string) =>
  request<unknown>(`${BASE}/${id}`, { method: 'DELETE' });

/** These three only start the work; the result appears on the lead. */
export const checkWebsite = (id: string) =>
  request<unknown>(`${BASE}/${id}/analyze-website`, {
    method: 'POST',
    params: { force: true },
  });

export const checkCompetitors = (id: string) =>
  request<unknown>(`${BASE}/${id}/analyze-competitors`, {
    method: 'POST',
    params: { force: true },
  });

export const startSalesAgent = (id: string) =>
  request<unknown>(`${BASE}/${id}/sales-agent/init`, { method: 'POST' });

export const rewriteSalesText = (id: string, target: string) =>
  request<unknown>(`${BASE}/${id}/sales-agent/regenerate`, {
    method: 'POST',
    body: { target },
    timeoutMs: SLOW_TIMEOUT_MS,
  });

export const askSalesAgent = (id: string, message: string) =>
  request<{ response: string }>(`${BASE}/${id}/sales-agent/chat`, {
    method: 'POST',
    body: { message },
    timeoutMs: SLOW_TIMEOUT_MS,
  });
