import type { Lead } from '../api/leads';
import type { Tone } from '../theme';

export type StageId =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'proposal_sent'
  | 'negotiation'
  | 'won'
  | 'lost';

/** Same columns and stored values as the web board. */
export const STAGES: {
  id: StageId;
  label: string;
  status: string;
  tone: Tone;
}[] = [
  { id: 'new', label: 'New', status: 'New', tone: 'indigo' },
  { id: 'contacted', label: 'Contacted', status: 'Contacted', tone: 'amber' },
  { id: 'qualified', label: 'Qualified', status: 'Qualified', tone: 'cyan' },
  {
    id: 'proposal_sent',
    label: 'Proposal sent',
    status: 'Proposal Sent',
    tone: 'pink',
  },
  {
    id: 'negotiation',
    label: 'Negotiation',
    status: 'Negotiation',
    tone: 'amber',
  },
  { id: 'won', label: 'Won', status: 'Closed', tone: 'green' },
  { id: 'lost', label: 'Lost', status: 'Proposal Declined', tone: 'red' },
];

export type SourceId = 'hub' | 'finder' | 'manual';

export const SOURCES: Record<SourceId, { label: string; tone: Tone }> = {
  hub: { label: 'Opportunity', tone: 'indigo' },
  finder: { label: 'Lead Finder', tone: 'cyan' },
  manual: { label: 'Manual', tone: 'neutral' },
};

type StageFields = Pick<Lead, 'status' | 'proposals'>;

export function stageOf(lead: StageFields) {
  const exact = STAGES.find(stage => stage.status === lead.status);
  if (exact) {
    return exact;
  }
  // Older statuses, placed where the web board puts them.
  const id =
    lead.status === 'Replied' && lead.proposals?.length
      ? 'proposal_sent'
      : 'contacted';
  return STAGES.find(stage => stage.id === id)!;
}

export function sourceOf({ place_id }: Pick<Lead, 'place_id'>): SourceId {
  if (place_id?.startsWith('hub:')) {
    return 'hub';
  }
  // The handoff guide says "manual:", the web app writes "manual_".
  return /^manual[_:]/.test(place_id ?? '') ? 'manual' : 'finder';
}

/** The opportunity a lead was made from. */
export const opportunityIdOf = (lead: Pick<Lead, 'place_id'>) =>
  sourceOf(lead) === 'hub' ? lead.place_id.slice(4) : null;

/** Manual leads store the word "manual" because the server needs a city. */
export const leadPlace = (lead: Pick<Lead, 'address' | 'city'>) =>
  lead.address || (lead.city === 'manual' ? null : lead.city);

export function filterLeads(
  leads: Lead[],
  search: string,
  source: SourceId | 'all',
) {
  const query = search.trim().toLowerCase();
  return leads.filter(
    lead =>
      (source === 'all' || sourceOf(lead) === source) &&
      (!query ||
        [lead.name, lead.address, lead.city, lead.email, lead.phone].some(
          value => value?.toLowerCase().includes(query),
        )),
  );
}

export function pipelineStats(leads: Lead[]) {
  const count = (...ids: StageId[]) =>
    leads.filter(lead => ids.includes(stageOf(lead).id)).length;
  const won = count('won');
  const lost = count('lost');
  return {
    open: leads.length - won - lost,
    proposals: count('proposal_sent', 'negotiation'),
    won,
    winRate: won + lost ? Math.round((won / (won + lost)) * 100) : null,
  };
}

/** The server writes "[2026-12-23 11:20] text", in UTC. */
export function parseNote(note: string) {
  const match = note.match(/^\[(\d{4}-\d\d-\d\d) (\d\d:\d\d)\] ([\s\S]*)$/);
  return match
    ? { at: `${match[1]}T${match[2]}:00Z`, text: match[3] }
    : { at: null, text: note };
}
