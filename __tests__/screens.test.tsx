import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { remindersFor } from '../src/reminders';
import { closesSoon } from '../src/api/home';
import { AutomationScreen } from '../src/screens/AutomationScreen';
import * as dialog from '../src/components/ConfirmDialog';
import { AuthProvider } from '../src/auth/AuthContext';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { runFullAnalysis } from '../src/api/analyzer';
import { setTokens } from '../src/api/client';
import { nextPageOffset } from '../src/components/PagedList';
import { parseGroups, parseList, proposalOf } from '../src/leadEngine/format';
import {
  DEFAULT_FILTERS,
  filtersFromSaved,
} from '../src/opportunities/filters';
import { FiltersProvider } from '../src/opportunities/FiltersContext';
import { AnalysisScreen } from '../src/screens/AnalysisScreen';
import { AnalyticsScreen } from '../src/screens/AnalyticsScreen';
import { AnalyzerScreen } from '../src/screens/AnalyzerScreen';
import { CompanyScreen } from '../src/screens/CompanyScreen';
import { CopilotScreen } from '../src/screens/CopilotScreen';
import { CrmScreen } from '../src/screens/CrmScreen';
import { DraftScreen } from '../src/screens/DraftScreen';
import { DraftsScreen } from '../src/screens/DraftsScreen';
import { FinderLeadScreen } from '../src/screens/FinderLeadScreen';
import { LeadDetailScreen } from '../src/screens/LeadDetailScreen';
import { LeadEngineScreen } from '../src/screens/LeadEngineScreen';
import { LeadFinderScreen } from '../src/screens/LeadFinderScreen';
import { MoreScreen } from '../src/screens/MoreScreen';
import {
  LeadReportsScreen,
  missingFrom,
} from '../src/screens/LeadReportsScreen';
import { NewLeadScreen } from '../src/screens/NewLeadScreen';
import { NotificationsScreen } from '../src/screens/NotificationsScreen';
import { OpportunityDetailScreen } from '../src/screens/OpportunityDetailScreen';
import { ProposalsScreen } from '../src/screens/ProposalsScreen';
import { ResumesScreen } from '../src/screens/ResumesScreen';
import { SalesAgentScreen } from '../src/screens/SalesAgentScreen';
import { SavedSearchesScreen } from '../src/screens/SavedSearchesScreen';
import { ScanScreen } from '../src/screens/ScanScreen';
import { SourcesScreen } from '../src/screens/SourcesScreen';
import { TendersScreen, isPast } from '../src/screens/TendersScreen';

const at = '2026-12-20T10:00:00Z';
const lead = {
  _id: 'l1',
  name: 'Green Cafe',
  city: null,
  place_id: 'ChIJ1',
  business_type: 'Cafe',
  status: 'New',
  phone: '+91 98',
  notes: ['[2026-12-20 09:15] Called'],
  proposals: [{ content: 'Old pitch' }, { content: 'New pitch' }],
  gap_labels: ['No website'],
  added_to_crm: true,
  rating: 4.1,
  website_intelligence: {
    seo_audit: { score: 35, has_sitemap: false },
    executive_summary: { weaknesses: ['Slow site'] },
    analyzed_at: at,
  },
  competitor_analysis: {
    comparison_date: at,
    averages: { rating: 4.64, reviews_count: 90 },
    competitors: [
      { name: 'Blue Cafe', rating: 5, reviews_count: 9, distance_km: 1 },
    ],
  },
  sales_agent: {
    email_sequence: { email_1: { subject: 'Your site', body: 'We can help' } },
  },
};
const source = {
  company_profile: { name: 'Acme' },
  reviews: [{ source: 'Google', text: 'Slow support' }],
  gap_analysis: {
    executive_summary: 'Weak online',
    identified_gaps: [{ title: 'No replies', severity: 'High' }],
    recommendations: ['Reply faster'],
  },
};
const draft = {
  id: 'd1',
  company_id: null,
  status: 'draft',
  company_name: 'Acme',
  email: 'a@acme.example',
  subject: 'Hello',
  body: 'A message',
  created_at: at,
};
const company = {
  id: 'c1',
  company_name: 'Orbit Ltd',
  company_url: 'https://orbit.example',
  status: 'proposal_generated',
  match_score: 80,
  priority: 'High',
  services: '["Design"]',
  pain_points: '{"website_issues":["Slow pages"]}',
  ai_proposal: [
    { output: { email_subject: 'Hi', email_body: 'Faster pages' } },
  ],
  created_at: at,
};
const opp = {
  id: 'o1',
  type: 'job',
  title: 'Shop redesign',
  status: 'new',
  score: 80,
  tags: [],
  sources: [],
  skills: [],
  budget_min: null,
  budget_max: null,
  first_seen_at: at,
  analysis: { summary: 'They need a shop', deliverables: ['A theme'] },
};

let replies: Record<string, unknown>;
let calls: { method: string; path: string; body: any }[];
let app: ReactTestRenderer.ReactTestRenderer;
let client: QueryClient;
const alert = () => dialog.showMessage as jest.Mock;
const asked = () => dialog.askToConfirm as jest.Mock;

const Stack = createNativeStackNavigator();
const Start = () => <Text>start</Text>;

beforeEach(() => {
  calls = [];
  replies = {
    'GET /opportunity-hub/opportunities/o1': opp,
    'GET /opportunity-hub/opportunities/o1/proposals': [
      {
        id: 'p1',
        version: 1,
        tone: 'friendly',
        body: 'Dear client',
        status: 'draft',
      },
    ],
    'GET /opportunity-hub/opportunities': { total: 1, items: [opp] },
    'GET /opportunity-hub/resumes': [
      {
        id: 'r1',
        name: 'Team CV',
        filename: 'cv.pdf',
        size: 2048,
        is_default: true,
        created_at: at,
      },
    ],
    'GET /leads-finder/leads/crm-pipeline': [lead],
    'GET /leads-finder/leads/l1': lead,
    'GET /leads-finder/scanner/industries': { industries: ['Hotels'] },
    'GET /api/v1/leads': {
      items: [{ id: 'l1', company_name: 'Green Cafe', raw: {} }],
      total_count: 1,
    },
    'GET /email-intel/drafts': { items: [draft], total_count: 1 },
    'GET /email-intel/drafts/d1': draft,
    'GET /lead-engine/companies': { items: [company], total_count: 1 },
    'GET /lead-engine/companies/c1': company,
    'GET /lead-engine/runs/active': null,
    'GET /lead-engine/batches/active': null,
    'GET /lead-engine/runs/notifications': {
      items: [
        {
          id: 'n1',
          error: 'Timed out',
          input: { company_name: 'Zed' },
          completed_at: at,
        },
      ],
      unread_count: 1,
    },
    'GET /gap/api/v1/history': [
      {
        id: 'a1',
        type: 'new_analysis',
        company_name: 'Acme',
        website: null,
        created_at: at,
      },
    ],
    'GET /gap/api/v1/new-analysis/history/a1': {
      result: {
        companyName: 'Acme',
        website: 'https://acme.example',
        gapResult: source,
        deepInsightResult: { overall_summary: 'All in all' },
      },
    },
    'GET /gap/api/v1/social/reddit/history/a2': source,
    'GET /opportunity-hub/saved-searches': [
      { id: 's1', name: 'Remote Shopify', params: {} },
    ],
    'GET /opportunity-hub/sources': [
      {
        key: 'remote_ok',
        name: null,
        enabled: true,
        schedule_minutes: 120,
        status: 'healthy',
      },
    ],
    'GET /opportunity-hub/runs': [
      { id: 'x1', source: 'remote_ok', status: 'success', created: 3 },
    ],
    'GET /opportunity-hub/analytics/summary': {
      totals: {
        new_in_period: 41,
        hot_in_period: 0,
        saved: 0,
        in_progress: 0,
        converted_to_lead: 0,
        spam_hidden: 0,
      },
      funnel: { saved: 2 },
      by_type: { job: 5 },
      by_source: [{ source: 'remote_ok', count: 5, hot: 1 }],
      daily: [{ date: '2026-12-20', count: 0 }],
    },
    'GET /api/v1/opportunities/notifications': { data: [] },
    'GET /api/v1/opportunities/stats': { data: { discovered_count: 12 } },
    'GET /api/v1/opportunities': {
      data: [
        {
          id: 't1',
          title: 'City portal',
          agency: 'City',
          recommendation: 'PARTNER_REQUIRED',
          match_score: 71.4,
          estimated_budget: 0,
          deadline_date: 'N/A',
          tech_stack: [],
        },
      ],
    },
  };
  jest.spyOn(dialog, 'showMessage').mockImplementation(() => {});
  jest.spyOn(dialog, 'askToConfirm').mockImplementation(() => {});
  setTokens({ access_token: 'a', refresh_token: 'r' });
  (globalThis as any).fetch = jest.fn(async (url: string, init: any) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method: init.method, path, body });
    const key = `${init.method} ${path}`;
    const reply = replies[key];
    if (reply instanceof Error) {
      throw reply;
    }
    return key in replies
      ? { status: 200, text: async () => JSON.stringify(reply) }
      : { status: 404, text: async () => '{"detail":"No mock for this"}' };
  });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
});

afterEach(async () => {
  await act(async () => app?.unmount());
  client.clear();
  jest.restoreAllMocks();
});

const textOf = () =>
  app.root
    .findAllByType(Text)
    .map(node => [node.props.children].flat(5).join(''))
    .join('\n');
const settle = async (ready: () => boolean) => {
  for (let tries = 0; tries < 100 && !ready(); tries++) {
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 10));
    });
  }
};
const shows = async (text: string) => {
  await settle(() => textOf().includes(text));
  expect(textOf()).toContain(text);
};
const find = (testID: string) => app.root.findAllByProps({ testID })[0];
const press = (testID: string) => act(() => find(testID).props.onPress());
const type = (testID: string, text: string) =>
  act(() => find(testID).props.onChangeText(text));

/** Opens a screen on top of another one, so that it can go back. */
async function open(Screen: any, params: object = {}) {
  await act(async () => {
    app = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <FiltersProvider>
          <NavigationContainer
            initialState={{
              index: 1,
              routes: [{ name: 'Start' }, { name: 'Screen', params }],
            }}
          >
            <Stack.Navigator>
              <Stack.Screen name="Start" component={Start} />
              <Stack.Screen name="Screen" component={Screen} />
            </Stack.Navigator>
          </NavigationContainer>
        </FiltersProvider>
      </QueryClientProvider>,
    );
  });
}

test.each<[string, any, object, string[]]>([
  [
    'opportunity',
    OpportunityDetailScreen,
    { id: 'o1' },
    ['Shop redesign', 'They need a shop', '• A theme'],
  ],
  [
    'proposals',
    ProposalsScreen,
    { id: 'o1' },
    ['Version 1', 'Friendly · Draft'],
  ],
  ['resumes', ResumesScreen, {}, ['Team CV', '2 KB']],
  ['CRM', CrmScreen, {}, ['Green Cafe', 'New 1']],
  [
    'CRM lead',
    LeadDetailScreen,
    { id: 'l1' },
    ['Green Cafe', '+91 98', 'Called'],
  ],
  ['emails', DraftsScreen, {}, ['Acme', 'To send']],
  [
    'Lead Engine',
    LeadEngineScreen,
    {},
    ['Orbit Ltd', 'Email ready', 'Start research'],
  ],
  [
    'company',
    CompanyScreen,
    { id: 'c1' },
    ['Slow pages', 'Faster pages', 'Make an email draft'],
  ],
  ['Lead Finder', LeadFinderScreen, {}, ['Green Cafe', '1 leads']],
  [
    'finder lead',
    FinderLeadScreen,
    { id: 'l1' },
    ['No website', 'New pitch', 'Open in CRM'],
  ],
  ['scan', ScanScreen, {}, ['Hotels', '5 km']],
  ['tenders', TendersScreen, {}, ['City portal', 'Partner Required', '12']],
  ['analyzer', AnalyzerScreen, {}, ['Acme', 'Full report']],
  [
    'full report',
    AnalysisScreen,
    { type: 'new_analysis', id: 'a1' },
    ['All in all', '1 problems', 'No data'],
  ],
  [
    'one source',
    AnalysisScreen,
    { type: 'reddit', id: 'a2' },
    ['No replies', '• Reply faster', 'Slow support'],
  ],
  [
    'lead reports',
    LeadReportsScreen,
    { id: 'l1' },
    ['SEO 35', '• Slow site', '• Sitemap', 'Blue Cafe'],
  ],
  ['sales texts', SalesAgentScreen, { id: 'l1' }, ['We can help', 'WhatsApp']],
  ['analytics', AnalyticsScreen, {}, ['41', 'Remote Ok (1 hot)']],
  ['sources', SourcesScreen, {}, ['Remote Ok', 'Every 2 h', '3 new']],
  ['saved searches', SavedSearchesScreen, {}, ['Remote Shopify']],
  [
    'notifications',
    NotificationsScreen,
    {},
    ['Zed', 'Timed out', 'Shop redesign'],
  ],
])('shows the %s screen', async (_name, Screen, params, texts) => {
  await open(Screen, params);
  for (const text of texts) {
    await shows(text);
  }
});

test('sends an email draft only after the confirmation', async () => {
  replies['POST /email-intel/drafts/d1/send'] = { ...draft, status: 'sent' };
  await open(DraftScreen, { id: 'd1' });
  await shows('Review and send');
  type('draft-subject', 'Changed');
  press('draft-send');
  const posts = () => calls.filter(call => call.method === 'POST');
  expect(posts()).toEqual([]);
  expect(asked().mock.calls[0][0]).toBe('Send this email?');

  act(() => asked().mock.calls[0][2][1].onPress());
  await settle(() => alert().mock.calls.length > 0);
  expect(posts()).toEqual([
    {
      method: 'POST',
      path: '/email-intel/drafts/d1/send',
      body: {
        email: 'a@acme.example',
        subject: 'Changed',
        body: 'A message',
        include_meeting_link: false,
      },
    },
  ]);
  expect(alert().mock.calls[0][0]).toBe('Email sent');
  // A sent email cannot be sent a second time.
  await settle(() => !find('draft-send'));
  expect(find('draft-send')).toBeUndefined();
});

test('Copilot keeps the question after an error and sends the history', async () => {
  const path = 'POST /opportunity-hub/copilot/chat';
  replies[path] = new TypeError('Network request failed');
  await open(CopilotScreen);
  type('copilot-input', 'First?');
  press('copilot-send');
  await shows('Try again');

  replies[path] = { reply: 'Yes', ai_used: false };
  const retry = app.root.findAllByProps({ label: 'Try again' })[0];
  act(() => {
    retry.props.onPress();
  });
  await shows('Basic answer');
  type('copilot-input', 'Second?');
  press('copilot-send');
  await settle(() => calls.length === 3);
  expect(calls.map(call => call.body)).toEqual([
    { message: 'First?', opportunity_id: null, history: [] },
    { message: 'First?', opportunity_id: null, history: [] },
    {
      message: 'Second?',
      opportunity_id: null,
      history: [
        { role: 'user', content: 'First?' },
        { role: 'assistant', content: 'Yes' },
      ],
    },
  ]);
});

test('a new lead has every field the pipeline needs, then goes back', async () => {
  replies['POST /leads-finder/leads'] = lead;
  await open(NewLeadScreen);
  type('lead-name', ' Zed ');
  press('lead-save');
  await settle(() => !find('lead-name'));
  expect(find('lead-name')).toBeUndefined();
  expect(alert()).not.toHaveBeenCalled();
  expect(calls[0].body).toMatchObject({
    name: 'Zed',
    place_id: expect.stringMatching(/^manual_\d+$/),
    location: { lat: 0, lng: 0 },
    city: 'manual',
    status: 'New',
    added_to_crm: true,
  });
});

test('removing a lead goes back to the list', async () => {
  replies['PATCH /leads-finder/leads/l1/crm-pipeline'] = {
    added_to_crm: false,
  };
  await open(LeadDetailScreen, { id: 'l1' });
  await shows('Remove from pipeline');
  type('lead-note', 'Not saved');
  press('lead-remove');
  act(() => asked().mock.calls[0][2][1].onPress());
  await settle(() => !find('lead-detail'));
  await shows('start');
  // Unsaved typing is not asked about again once the lead is gone.
  expect(asked()).toHaveBeenCalledTimes(1);
});

test('reads the research fields in every shape they were stored in', () => {
  expect(parseList('["A","B"]')).toEqual(['A', 'B']);
  expect(parseList('Plain text')).toEqual(['Plain text']);
  expect(parseList(null)).toEqual([]);
  expect(parseGroups('{"seo":["X"],"empty":[]}')).toEqual([
    { name: 'seo', items: ['X'] },
  ]);
  expect(parseGroups('["X"]')).toEqual([{ name: '', items: ['X'] }]);
  const output = { email_subject: 'S', email_body: 'B' };
  const expected = { subject: 'S', hook: '', body: 'B' };
  expect(proposalOf({ ai_proposal: [{ output }] })).toEqual(expected);
  expect(proposalOf({ ai_proposal: { output } })).toEqual(expected);
  expect(proposalOf({ ai_proposal: null })).toBeNull();
});

test('pages until the total, or until a short page without a total', () => {
  const page = (count: number, total: number | null) => ({
    items: Array(count).fill(0),
    total,
  });
  expect(nextPageOffset([page(2, 3)], 2)).toBe(2);
  expect(nextPageOffset([page(2, 3), page(1, 3)], 2)).toBeUndefined();
  expect(nextPageOffset([page(2, null)], 2)).toBe(2);
  expect(nextPageOffset([page(1, null)], 2)).toBeUndefined();
});

test('a full analysis keeps the sources that worked and saves them', async () => {
  replies['POST /gap/api/v1/gap-analysis/analyze'] = source;
  replies['POST /gap/api/v1/new-analysis/save'] = { id: 'a9' };
  const input = {
    company: 'Acme',
    website: 'https://acme.example',
    competitor: '',
    competitorWebsite: '',
  };
  await expect(runFullAnalysis(input)).resolves.toBe('a9');
  expect(calls).toHaveLength(9);
  expect(calls[8].body.result).toMatchObject({
    companyName: 'Acme',
    gapResult: source,
    instagramResult: null,
    compGapResult: null,
  });

  delete replies['POST /gap/api/v1/gap-analysis/analyze'];
  calls = [];
  await expect(runFullAnalysis(input)).rejects.toThrow('No mock');
  expect(calls).toHaveLength(8);
});

test('reads saved filters and failed website checks safely', () => {
  expect(
    filtersFromSaved({ q: 'shopify', types: 'job', minScore: null, page: 2 }),
  ).toEqual({ ...DEFAULT_FILTERS, q: 'shopify' });
  expect(
    missingFrom({
      score: 3,
      has_live_chat: false,
      has_ssl: true,
      missing_h1: false,
    }),
  ).toEqual(['Live Chat']);
});

test('knows when a tender has ended', () => {
  const now = new Date(2026, 9, 21, 12).getTime();
  expect(isPast('Oct 20, 2026', now)).toBe(true);
  expect(isPast('Oct 21, 2026', now)).toBe(false);
  expect(isPast('N/A', now)).toBe(false);
});

test('logging out asks in a popup, not an alert', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <NavigationContainer>
            <MoreScreen />
          </NavigationContainer>
        </AuthProvider>
      </QueryClientProvider>,
    );
  });
  const byId = (testID: string) => tree.root.findAllByProps({ testID })[0];
  const tap = (testID: string) => act(async () => byId(testID).props.onPress());

  expect(byId('confirm-ok')).toBeUndefined();
  await tap('logout');
  expect(byId('confirm-ok')).toBeDefined();
  expect(alert()).not.toHaveBeenCalled();
  await tap('confirm-cancel');
  expect(byId('confirm-ok')).toBeUndefined();
  await act(async () => tree.unmount());
});

test('the job fetcher starts the ready sources only after confirming', async () => {
  replies['GET /opportunity-hub/sources'] = [
    { key: 'a', name: 'Alpha', enabled: true, status: 'healthy' },
    { key: 'b', name: 'Beta', enabled: false, status: 'disabled' },
    { key: 'c', name: 'Gamma', enabled: true, status: 'needs_credentials' },
  ];
  replies['GET /opportunity-hub/runs'] = [];
  replies['POST /opportunity-hub/sources/a/run'] = {};
  await open(AutomationScreen);
  await settle(() => !!find('start-fetcher'));
  press('start-fetcher');
  const posts = () => calls.filter(call => call.method === 'POST');
  expect(posts()).toEqual([]);
  act(() => asked().mock.calls[0][2][1].onPress());
  await settle(() => posts().length > 0);
  expect(posts().map(call => call.path)).toEqual([
    '/opportunity-hub/sources/a/run',
  ]);
});

test('only deadlines in the coming week are closing soon', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  expect(closesSoon('2026-12-25T00:00:00Z', now)).toBe(true);
  expect(closesSoon('2026-12-20T00:00:00Z', now)).toBe(false);
  expect(closesSoon('2027-01-20T00:00:00Z', now)).toBe(false);
  expect(closesSoon(null, now)).toBe(false);
});

test('stop turns the sources off and resume turns the same ones on', async () => {
  const sources = (enabled: boolean) => [
    { key: 'a', name: 'Alpha', enabled, status: 'healthy' },
    { key: 'b', name: 'Beta', enabled: false, status: 'disabled' },
  ];
  replies['GET /opportunity-hub/sources'] = sources(true);
  replies['GET /opportunity-hub/runs'] = [];
  replies['PATCH /opportunity-hub/sources/a'] = sources(false)[0];
  await open(AutomationScreen);
  await settle(() => !!find('stop-fetcher'));
  press('stop-fetcher');
  replies['GET /opportunity-hub/sources'] = sources(false);
  act(() => asked().mock.calls[0][2][1].onPress());
  await settle(() => !!find('resume-fetcher'));
  press('resume-fetcher');
  const patches = () => calls.filter(call => call.method === 'PATCH');
  await settle(() => patches().length > 1);
  expect(patches().map(call => [call.path, call.body])).toEqual([
    ['/opportunity-hub/sources/a', { enabled: false }],
    ['/opportunity-hub/sources/a', { enabled: true }],
  ]);
});

test('reminds a day before a deadline that is still ahead', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  const item = (id: string, deadline_at: string | null) =>
    ({ id, title: id, deadline_at } as any);
  expect(
    remindersFor(
      [
        item('later', '2026-12-30T00:00:00Z'),
        item('soon', '2026-12-25T00:00:00Z'),
        item('today', '2026-12-23T12:00:00Z'),
        item('none', null),
      ],
      now,
    ).map(reminder => [reminder.body, new Date(reminder.at).toISOString()]),
  ).toEqual([
    ['soon', '2026-12-24T00:00:00.000Z'],
    ['later', '2026-12-29T00:00:00.000Z'],
  ]);
});
