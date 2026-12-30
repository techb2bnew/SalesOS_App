import {
  ApiError,
  buildQuery,
  messageFromBody,
  request,
  setSessionHandlers,
  setTokens,
} from '../src/api/client';

const reply = (status: number, body: unknown) => ({
  status,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});
const fetchMock = jest.fn();
const onTokensRenewed = jest.fn();
const onSessionExpired = jest.fn();
const refreshCalls = () =>
  fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'));

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  (globalThis as any).fetch = fetchMock;
  setSessionHandlers({ onTokensRenewed, onSessionExpired });
  setTokens({ access_token: 'old', refresh_token: 'r1' });
});

/** Rejects the "old" token everywhere; refresh is answered by the test. */
const serverWith = (refresh: () => unknown) =>
  fetchMock.mockImplementation(async (url: string, init: any) => {
    if (url.endsWith('/auth/refresh')) {
      return refresh();
    }
    return init.headers.Authorization === 'Bearer new'
      ? reply(200, { ok: true })
      : reply(401, { detail: 'Token expired' });
  });

test('repeats list keys and drops empty values', () => {
  expect(
    buildQuery({ type: ['job', 'tender'], q: 'ui/ux & ai', a: '', b: null }),
  ).toBe('?type=job&type=tender&q=ui%2Fux%20%26%20ai');
});

test('reads string and list error details', () => {
  expect(messageFromBody(401, { detail: 'Invalid credentials' })).toBe(
    'Invalid credentials',
  );
  expect(
    messageFromBody(422, {
      detail: [{ loc: ['body', 'email'], msg: 'not a valid email' }],
    }),
  ).toBe('email: not a valid email');
});

test('requests that expire together share one refresh', async () => {
  serverWith(() =>
    reply(200, { data: { access_token: 'new', refresh_token: 'r2' } }),
  );
  const results = await Promise.all([request('/a'), request('/b')]);
  expect(results).toEqual([{ ok: true }, { ok: true }]);
  expect(refreshCalls()).toHaveLength(1);
  expect(onTokensRenewed).toHaveBeenCalledWith({
    access_token: 'new',
    refresh_token: 'r2',
  });
});

test('a refused refresh ends the session', async () => {
  serverWith(() => reply(401, { detail: 'Expired' }));
  await expect(request('/a')).rejects.toBeInstanceOf(ApiError);
  expect(onSessionExpired).toHaveBeenCalledTimes(1);
});

test('being offline during a refresh keeps the session', async () => {
  serverWith(() => {
    throw new TypeError('Network request failed');
  });
  await expect(request('/a')).rejects.toMatchObject({ status: 0 });
  expect(onSessionExpired).not.toHaveBeenCalled();
});

test('logging out during a refresh does not bring the session back', async () => {
  serverWith(() => {
    setTokens(null);
    return reply(200, { data: { access_token: 'new', refresh_token: 'r2' } });
  });
  await request('/a').catch(() => {});
  expect(onTokensRenewed).not.toHaveBeenCalled();
  await expect(request('/b')).rejects.toMatchObject({ status: 401 });
});

test('a wrong password does not trigger a refresh', async () => {
  fetchMock.mockResolvedValue(reply(401, { detail: 'Invalid credentials' }));
  await expect(
    request('/api/v1/auth/login', { method: 'POST', body: {}, auth: false }),
  ).rejects.toMatchObject({ message: 'Invalid credentials' });
  expect(refreshCalls()).toHaveLength(0);
});

test('an HTML page with status 200 is an error', async () => {
  fetchMock.mockResolvedValue(reply(200, '<!doctype html>'));
  await expect(request('/typo')).rejects.toBeInstanceOf(ApiError);
});

test('shows the reason for a 429 when the server gives one', () => {
  expect(messageFromBody(429, { detail: 'Daily limit reached' })).toBe(
    'Daily limit reached',
  );
  expect(messageFromBody(429, { error: 'Rate limit exceeded: 5/minute' })).toBe(
    'Too many attempts. Wait a minute and try again.',
  );
});

test('sends a form without a JSON content type', async () => {
  fetchMock.mockResolvedValue(reply(201, { id: '1' }));
  const form = new FormData();
  form.append('name', 'CV');
  await request('/resumes', { method: 'POST', body: form });
  const [, init] = fetchMock.mock.calls[0];
  expect(init.body).toBe(form);
  expect(init.headers['Content-Type']).toBeUndefined();
});
