import type { Opportunity, OpportunityPage } from '../src/api/opportunities';
import {
  DEFAULT_FILTERS,
  countActive,
  toParams,
} from '../src/opportunities/filters';
import { deadlineInfo, formatBudget } from '../src/opportunities/format';
import {
  applyUpdate,
  nextOffset,
  uniqueItems,
} from '../src/opportunities/hooks';

const opp = (id: string, status = 'new') => ({ id, status } as Opportunity);
const page = (ids: string[], total: number): OpportunityPage => ({
  total,
  limit: 2,
  offset: 0,
  items: ids.map(id => opp(id)),
});

test('default filters send only the field and sort', () => {
  const sent = Object.entries(toParams(DEFAULT_FILTERS)).filter(
    ([, value]) =>
      value !== undefined &&
      value !== '' &&
      !(Array.isArray(value) && !value.length),
  );
  expect(Object.fromEntries(sent)).toEqual({
    field: 'relevant',
    sort: 'score',
  });
  expect(countActive(DEFAULT_FILTERS)).toBe(0);
});

test('converts filters to backend parameters', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  expect(
    toParams(
      {
        ...DEFAULT_FILTERS,
        posted: '24h',
        budgetMin: '500',
        budgetMax: 'abc',
        status: 'saved',
      },
      now,
    ),
  ).toMatchObject({
    posted_after: '2026-12-22T00:00:00.000Z',
    budget_min: 500,
    budget_max: undefined,
    status: 'saved',
  });
});

test('paging stays in step after an item leaves the list', () => {
  const data = {
    pages: [page(['a', 'b'], 5), page(['c', 'd'], 5)],
    pageParams: [0, 2],
  };
  expect(nextOffset(data.pages[1], data.pages)).toBe(4);
  const next = applyUpdate(data, opp('b', 'irrelevant'), { status: 'active' });
  expect(uniqueItems(next.pages).map(item => item.id)).toEqual(['a', 'c', 'd']);
  expect(next.pages[1].total).toBe(4);
  expect(nextOffset(next.pages[1], next.pages)).toBe(3);
});

test('a list without the item is left alone', () => {
  const data = { pages: [page(['a'], 1)], pageParams: [0] };
  expect(applyUpdate(data, opp('z', 'saved'), { status: 'new' })).toBe(data);
});

test('formats budgets', () => {
  const base = { currency: 'USD', budget_type: null };
  expect(formatBudget({ ...base, budget_min: 1000, budget_max: 3500 })).toBe(
    '$1K – $3.5K',
  );
  expect(
    formatBudget({
      budget_min: 40,
      budget_max: null,
      currency: 'INR',
      budget_type: 'hourly',
    }),
  ).toBe('₹40/hr');
  expect(formatBudget({ ...base, budget_min: null, budget_max: null })).toBe(
    null,
  );
});

test('describes deadlines', () => {
  const now = Date.parse('2026-12-23T00:00:00Z');
  expect(deadlineInfo('2026-12-22T00:00:00Z', now)?.label).toBe(
    'Deadline passed',
  );
  expect(deadlineInfo('2026-12-25T01:00:00Z', now)).toEqual({
    label: 'Closes in 2d',
    tone: 'red',
  });
  expect(deadlineInfo(null, now)).toBeNull();
});
