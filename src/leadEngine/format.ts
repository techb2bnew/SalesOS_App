import type { Company, Run } from '../api/leadEngine';
import type { Tone } from '../theme';

export const COMPANY_STAGE: Record<string, { label: string; tone: Tone }> = {
  new: { label: 'Found', tone: 'neutral' },
  contact_found: { label: 'Contact found', tone: 'cyan' },
  analyzed: { label: 'Researched', tone: 'indigo' },
  proposal_generated: { label: 'Email ready', tone: 'green' },
};

export const PRIORITY_TONE: Record<string, Tone> = {
  High: 'red',
  Medium: 'amber',
  Low: 'neutral',
};

function parse(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

const strings = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap(strings);
  }
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
};

/** The research fields hold a JSON list, or sometimes plain text. */
export const parseList = (value: unknown) => strings(parse(value));

/** Pain points come grouped: {"website_issues": ["..."]}. */
export function parseGroups(
  value: unknown,
): { name: string; items: string[] }[] {
  const data = parse(value);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    const items = strings(data);
    return items.length ? [{ name: '', items }] : [];
  }
  return Object.entries(data)
    .map(([name, items]) => ({ name, items: strings(items) }))
    .filter(group => group.items.length > 0);
}

/** The workflow has stored both `[{output: {...}}]` and `{output: {...}}`. */
export function proposalOf(company: Pick<Company, 'ai_proposal'>) {
  const data = parse(company.ai_proposal);
  const item: any = Array.isArray(data) ? data[0] : data;
  const output = item?.output ?? item;
  const text = (key: string) =>
    typeof output?.[key] === 'string' ? (output[key] as string) : '';
  const proposal = {
    subject: text('email_subject'),
    hook: text('opening_hook'),
    body: text('email_body'),
  };
  // Without a subject or body the server refuses to make a draft from it.
  return proposal.subject || proposal.body ? proposal : null;
}

/** One search stores a list of one company; a CSV row stores the company. */
export function runCompanyName(run: Pick<Run, 'input'>) {
  const input: any = run.input;
  const company = input?.Company_list?.[0] ?? input;
  return typeof company?.company_name === 'string'
    ? company.company_name
    : 'Company';
}
