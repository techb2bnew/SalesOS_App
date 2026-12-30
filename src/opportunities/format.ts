import type { Opportunity, OpportunityStatus } from '../api/opportunities';
import type { Tone } from '../theme';

export const TYPE_META: Record<string, { label: string; tone: Tone }> = {
  freelance_project: { label: 'Freelance', tone: 'indigo' },
  job: { label: 'Job', tone: 'cyan' },
  tender: { label: 'Tender / RFP', tone: 'amber' },
  business_lead: { label: 'Business lead', tone: 'green' },
  agency_project: { label: 'Agency project', tone: 'pink' },
};

export const STATUS_META: Record<
  OpportunityStatus,
  { label: string; tone: Tone }
> = {
  new: { label: 'New', tone: 'neutral' },
  saved: { label: 'Saved', tone: 'indigo' },
  in_progress: { label: 'In progress', tone: 'amber' },
  closed: { label: 'Closed', tone: 'green' },
  irrelevant: { label: 'Not relevant', tone: 'red' },
};
export const STATUS_ORDER: OpportunityStatus[] = [
  'new',
  'saved',
  'in_progress',
  'closed',
  'irrelevant',
];

export const WORK_MODE_META: Record<string, { label: string; tone: Tone }> = {
  remote: { label: 'Remote', tone: 'green' },
  hybrid: { label: 'Hybrid', tone: 'amber' },
  onsite: { label: 'On-site', tone: 'neutral' },
};

export const BUDGET_TYPE_LABEL: Record<string, string> = {
  fixed: 'Fixed price',
  hourly: 'Hourly',
  estimated: 'Estimated',
};

export const SCORE_PARTS = [
  { key: 'fit', label: 'Skill fit', max: 40 },
  { key: 'budget', label: 'Budget', max: 15 },
  { key: 'work_mode', label: 'Work mode', max: 15 },
  { key: 'type', label: 'Type', max: 15 },
  { key: 'freshness', label: 'Freshness', max: 15 },
] as const;

export const typeMeta = (type: string) =>
  TYPE_META[type] ?? { label: humanizeKey(type), tone: 'neutral' as Tone };

export const scoreTone = (score: number): Tone =>
  score >= 70 ? 'amber' : score >= 50 ? 'green' : 'neutral';

/** Same names as the web app. */
const SOURCE_LABELS: Record<string, string> = {
  legacy_freelance_upwork: 'Upwork',
  legacy_freelance_linkedin: 'LinkedIn',
  remotejobs_org: 'RemoteJobs.org',
  remoteok: 'Remote OK',
  weworkremotely: 'We Work Remotely',
  hackernews: 'Hacker News',
  workingnomads: 'Working Nomads',
  ted_europa: 'TED (EU tenders)',
  uk_contracts_finder: 'UK Contracts Finder',
  worldbank_procurement: 'World Bank',
  funding_rss: 'Funding news',
};

export const humanizeKey = (key: string | null) =>
  SOURCE_LABELS[key ?? ''] ??
  (key || '')
    .replace(/^legacy_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase());

export const place = (opp: Opportunity) =>
  // Many sources put the country in the location as well.
  [opp.location, opp.location?.includes(opp.country ?? '') ? null : opp.country]
    .filter(Boolean)
    .join(', ');

const parse = (iso: string | null | undefined) => {
  const time = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(time) ? null : time;
};

export function timeAgo(iso: string | null | undefined, now = Date.now()) {
  const time = parse(iso);
  if (time === null) {
    return null;
  }
  const minutes = Math.floor((now - time) / 60000);
  if (minutes < 1) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `${days}d ago`;
  }
  const months = Math.floor(days / 30);
  return months < 12
    ? `${months}mo ago`
    : `${Math.floor(days / 365) || 1}y ago`;
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDate(iso: string | null | undefined) {
  const time = parse(iso);
  if (time === null) {
    return null;
  }
  const date = new Date(time);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function deadlineInfo(
  iso: string | null,
  now = Date.now(),
): { label: string; tone: Tone } | null {
  const time = parse(iso);
  if (time === null) {
    return null;
  }
  if (time < now) {
    return { label: 'Deadline passed', tone: 'neutral' };
  }
  const days = Math.floor((time - now) / 86400000);
  if (days < 1) {
    return { label: 'Closes within 24h', tone: 'red' };
  }
  if (days <= 10) {
    return { label: `Closes in ${days}d`, tone: days <= 3 ? 'red' : 'amber' };
  }
  return { label: `Closes ${formatDate(iso)}`, tone: 'neutral' };
}

const SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  AUD: 'A$',
  CAD: 'C$',
};

function compact(value: number) {
  const units: [number, string][] = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (value >= size) {
      return `${Math.round((value / size) * 10) / 10}${suffix}`;
    }
  }
  return String(Math.round(value * 100) / 100);
}

export function formatBudget(
  opp: Pick<
    Opportunity,
    'budget_min' | 'budget_max' | 'currency' | 'budget_type'
  >,
) {
  const { budget_min: low, budget_max: high } = opp;
  const single = high ?? low;
  if (single === null) {
    return null;
  }
  const code = (opp.currency || '').toUpperCase();
  const symbol = SYMBOLS[code] ?? (code ? `${code} ` : '');
  const range =
    low !== null && high !== null && low !== high
      ? `${symbol}${compact(low)} – ${symbol}${compact(high)}`
      : `${symbol}${compact(single)}`;
  return opp.budget_type === 'hourly' ? `${range}/hr` : range;
}
