import { request } from './client';

/** The Website Analyzer is a separate service on the same server. */
const BASE = '/gap/api/v1';
/** Each source reads the web first and then asks the AI. */
const ANALYSIS_TIMEOUT_MS = 240000;

export type Gap = {
  title: string;
  description?: string;
  severity?: string;
  evidence?: string;
  root_cause?: string;
};

export type SourceResult = {
  company_profile?: {
    name?: string;
    industry?: string | null;
    description?: string | null;
    employee_count?: string | null;
  } | null;
  reviews?:
    | { source?: string; title?: string; text?: string; url?: string }[]
    | null;
  gap_analysis?: {
    executive_summary?: string;
    identified_gaps?: Gap[];
    recommendations?: string[];
  } | null;
};

export type Insight = {
  overall_summary: string;
  competitor_ranking?: string;
  why_lagging_behind?: string;
  key_overarching_gaps?: Gap[];
  unified_recommendations?: string[];
};

export type AnalyzerProposal = {
  proposal_summary?: string;
  proposed_solutions?: {
    service_name: string;
    addressed_gap?: string;
    value_proposition?: string;
  }[];
  next_steps?: string[];
};

/** `key` is the name the website saves the result under. */
export const SOURCES = [
  { type: 'general', key: 'gapResult', label: 'General' },
  { type: 'instagram', key: 'instagramResult', label: 'Instagram' },
  { type: 'linkedin', key: 'linkedinResult', label: 'LinkedIn' },
  { type: 'reddit', key: 'redditResult', label: 'Reddit' },
  { type: 'glassdoor', key: 'glassdoorResult', label: 'Glassdoor' },
  { type: 'g2', key: 'g2Result', label: 'G2' },
  { type: 'trustpilot', key: 'trustpilotResult', label: 'Trustpilot' },
  { type: 'twitter', key: 'twitterResult', label: 'Twitter' },
] as const;

export type SourceType = (typeof SOURCES)[number]['type'];
/** `new_analysis` is one report made from all eight sources. */
export type AnalysisType = SourceType | 'new_analysis';

type SourceKey = (typeof SOURCES)[number]['key'];
/** compInstagramResult and so on hold the competitor's results. */
type CompetitorKey = `comp${Capitalize<SourceKey>}`;
export type FullResult = Partial<
  Record<SourceKey | CompetitorKey, SourceResult | null>
> & {
  companyName: string;
  website: string;
  showCompetitor?: boolean;
  competitorName?: string;
  competitorWebsiteUrl?: string;
  deepInsightResult?: Insight | null;
  proposalResult?: AnalyzerProposal | null;
};

export const competitorKey = (key: SourceKey) =>
  `comp${key[0].toUpperCase()}${key.slice(1)}` as CompetitorKey;

const pathOf = (type: AnalysisType) =>
  type === 'new_analysis'
    ? `${BASE}/new-analysis`
    : type === 'general'
    ? `${BASE}/gap-analysis`
    : `${BASE}/social/${type}`;

export type HistoryItem = {
  id: string;
  type: AnalysisType;
  company_name: string;
  website: string | null;
  created_at: string;
};

export const listAnalyses = () =>
  request<HistoryItem[]>(`${BASE}/history`, { params: { limit: 100 } });

export const deleteAnalysis = (type: AnalysisType, id: string) =>
  request<unknown>(`${pathOf(type)}/${id}`, { method: 'DELETE' });

export const getSourceAnalysis = (type: SourceType, id: string) =>
  request<SourceResult>(`${pathOf(type)}/history/${id}`);

export const getFullAnalysis = (id: string) =>
  request<{ result: FullResult }>(
    `${pathOf('new_analysis')}/history/${id}`,
  ).then(item => item.result);

const analyze = (type: SourceType, company_name: string, website: string) =>
  request<SourceResult>(`${pathOf(type)}/analyze`, {
    method: 'POST',
    body: { company_name, website },
    timeoutMs: ANALYSIS_TIMEOUT_MS,
  });

export type AnalysisInput = {
  company: string;
  website: string;
  competitor: string;
  competitorWebsite: string;
};

/** Asks all eight sources, keeps what worked and saves it for the team. */
export async function runFullAnalysis(input: AnalysisInput) {
  const { company, website, competitor, competitorWebsite } = input;
  const all = (name: string, site: string) =>
    Promise.allSettled(SOURCES.map(({ type }) => analyze(type, name, site)));
  const [own, theirs] = await Promise.all([
    all(company, website),
    competitor ? all(competitor, competitorWebsite) : null,
  ]);
  const first = own.find(outcome => outcome.status === 'rejected');
  if (first && own.every(outcome => outcome.status === 'rejected')) {
    throw first.reason;
  }
  const result: FullResult = {
    companyName: company,
    website,
    showCompetitor: !!competitor,
    competitorName: competitor,
    competitorWebsiteUrl: competitorWebsite,
  };
  SOURCES.forEach(({ key }, index) => {
    const mine = own[index];
    const other = theirs?.[index];
    result[key] = mine.status === 'fulfilled' ? mine.value : null;
    result[competitorKey(key)] =
      other?.status === 'fulfilled' ? other.value : null;
  });
  const saved = await request<{ id: string }>(`${BASE}/new-analysis/save`, {
    method: 'POST',
    body: { company_name: company, website, result },
  });
  return saved.id;
}

const addToAnalysis = (id: string, result: Partial<FullResult>) =>
  request<unknown>(`${BASE}/new-analysis/${id}`, {
    method: 'PATCH',
    body: { result },
  });

export async function writeInsight(id: string, result: FullResult) {
  const body: Record<string, unknown> = {
    company_name: result.companyName,
    competitor_name: result.showCompetitor ? result.competitorName : null,
  };
  SOURCES.forEach(({ type, key }) => {
    const name = type === 'general' ? 'gap' : type;
    body[`${name}_result`] = result[key] ?? {};
    body[`comp_${name}_result`] = result[competitorKey(key)] ?? null;
  });
  const deepInsightResult = await request<Insight>(
    `${BASE}/analysis/deep-insight`,
    { method: 'POST', body, timeoutMs: ANALYSIS_TIMEOUT_MS },
  );
  await addToAnalysis(id, { deepInsightResult });
}

export async function writeAnalyzerProposal(id: string, result: FullResult) {
  const proposalResult = await request<AnalyzerProposal>(
    `${BASE}/analysis/generate-proposal`,
    {
      method: 'POST',
      body: {
        company_name: result.companyName,
        deep_insight_result: result.deepInsightResult,
      },
      timeoutMs: ANALYSIS_TIMEOUT_MS,
    },
  );
  await addToAnalysis(id, { proposalResult });
}
