import type { Lead } from '../src/api/leads';
import { setInPipeline } from '../src/api/leads';
import { setTokens } from '../src/api/client';
import {
  filterLeads,
  leadPlace,
  opportunityIdOf,
  parseNote,
  pipelineStats,
  sourceOf,
  stageOf,
} from '../src/crm/stages';

const lead = (patch: Partial<Lead>): Lead => ({
  _id: '1',
  name: 'Acme',
  address: null,
  city: null,
  phone: null,
  website: null,
  email: null,
  linkedin: null,
  owner_name: null,
  place_id: 'ChIJ1',
  business_type: 'shop',
  status: 'New',
  added_to_crm: true,
  notes: [],
  proposals: [],
  rating: null,
  reviews_count: null,
  gap_labels: [],
  ...patch,
});

test('maps stored statuses to stages, old ones like the web board', () => {
  const stage = (patch: Partial<Lead>) => stageOf(lead(patch)).id;
  expect(stage({ status: 'Closed' })).toBe('won');
  expect(stage({ status: 'Proposal Declined' })).toBe('lost');
  expect(stage({ status: 'Replied' })).toBe('contacted');
  expect(stage({ status: 'Replied', proposals: [{}] })).toBe('proposal_sent');
  expect(stage({ status: 'Something old' })).toBe('contacted');
});

test('reads the source from the place id', () => {
  expect(sourceOf({ place_id: 'hub:abc' })).toBe('hub');
  expect(opportunityIdOf({ place_id: 'hub:abc' })).toBe('abc');
  expect(sourceOf({ place_id: 'manual_17' })).toBe('manual');
  expect(sourceOf({ place_id: 'manual:17' })).toBe('manual');
  expect(sourceOf({ place_id: 'ChIJ1' })).toBe('finder');
  expect(opportunityIdOf({ place_id: 'ChIJ1' })).toBeNull();
});

test('hides the placeholder city of a manual lead', () => {
  expect(leadPlace({ address: null, city: 'manual' })).toBeNull();
  expect(leadPlace({ address: null, city: 'Pune' })).toBe('Pune');
});

test('filters by text and source together', () => {
  const leads = [
    lead({ _id: '1', name: 'Green Cafe' }),
    lead({ _id: '2', name: 'Green Gym', place_id: 'hub:9' }),
    lead({ _id: '3', name: 'Dental', email: 'hi@GREEN.com' }),
  ];
  const ids = (search: string, source: 'all' | 'hub') =>
    filterLeads(leads, search, source).map(item => item._id);
  expect(ids(' green ', 'all')).toEqual(['1', '2', '3']);
  expect(ids('green', 'hub')).toEqual(['2']);
});

test('counts the pipeline', () => {
  const statuses = [
    'New',
    'Negotiation',
    'Closed',
    'Closed',
    'Proposal Declined',
  ];
  expect(pipelineStats(statuses.map(status => lead({ status })))).toEqual({
    open: 2,
    proposals: 1,
    won: 2,
    winRate: 67,
  });
  expect(pipelineStats([]).winRate).toBeNull();
});

test('splits a note into its UTC time and text', () => {
  expect(parseNote('[2026-12-23 11:20] Called\nagain')).toEqual({
    at: '2026-12-23T11:20:00Z',
    text: 'Called\nagain',
  });
  expect(parseNote('From Opportunity Hub').at).toBeNull();
});

test('removing a lead a teammate already removed does not add it back', async () => {
  setTokens({ access_token: 'a', refresh_token: 'r' });
  let inPipeline = false;
  (globalThis as any).fetch = jest.fn(async () => {
    inPipeline = !inPipeline;
    return {
      status: 200,
      text: async () => JSON.stringify({ added_to_crm: inPipeline }),
    };
  });
  await setInPipeline('1', false);
  expect(inPipeline).toBe(false);
});
