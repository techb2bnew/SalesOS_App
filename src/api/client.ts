import { API_BASE_URL } from '../config';

export type Tokens = { access_token: string; refresh_token: string };

type ParamValue = string | number | boolean | undefined | null;
export type Params = Record<string, ParamValue | string[]>;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  params?: Params;
  body?: unknown;
  /** False for login and refresh, which must not send or renew a token. */
  auth?: boolean;
  timeoutMs?: number;
};

const TIMEOUT_MS = 30000;
/** The AI and the mail server can take much longer than normal calls. */
export const SLOW_TIMEOUT_MS = 120000;

export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const errorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
) => (error instanceof ApiError ? error.message : fallback);

let tokens: Tokens | null = null;
let onTokensRenewed: (next: Tokens) => void = () => {};
let onSessionExpired: () => void = () => {};
let refreshing: Promise<Tokens> | null = null;

export function setTokens(next: Tokens | null) {
  tokens = next;
  refreshing = null;
}

export function setSessionHandlers(handlers: {
  onTokensRenewed: (next: Tokens) => void;
  onSessionExpired: () => void;
}) {
  onTokensRenewed = handlers.onTokensRenewed;
  onSessionExpired = handlers.onSessionExpired;
}

/** FastAPI reads lists as `type=a&type=b`, so arrays repeat the key. */
export function buildQuery(params: Params = {}) {
  const parts: string[] = [];
  const add = (key: string, value: ParamValue) => {
    if (value === undefined || value === null || value === '') {
      return;
    }
    parts.push(
      `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    );
  };
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach(item => add(key, item));
    } else {
      add(key, value);
    }
  });
  return parts.length ? `?${parts.join('&')}` : '';
}

/** `detail` is a string on most errors but a list of objects on a 422. */
export function messageFromBody(status: number, body: any): string {
  const detail = body?.detail;
  if (typeof detail === 'string' && detail) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map(item => {
        const field = (item?.loc || []).slice(1).join('.');
        return field ? `${field}: ${item?.msg}` : String(item?.msg);
      })
      .join('\n');
  }
  if (typeof body?.message === 'string' && body.message) {
    return body.message;
  }
  if (status === 429) {
    return 'Too many attempts. Wait a minute and try again.';
  }
  return status >= 500
    ? 'The server had a problem. Please try again.'
    : 'Something went wrong. Please try again.';
}

let online = true;
const watchers = new Set<() => void>();

export const isOnline = () => online;

export function onConnectionChange(watcher: () => void) {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
}

function setOnline(next: boolean) {
  if (next !== online) {
    online = next;
    watchers.forEach(watcher => watcher());
  }
}

/** Any answer at all from the server means the connection is back. */
export const probe = () =>
  fetch(API_BASE_URL, { method: 'HEAD' }).then(
    () => setOnline(true),
    () => {},
  );

async function send(
  path: string,
  { method = 'GET', params, body, timeoutMs = TIMEOUT_MS }: RequestOptions,
  accessToken?: string,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const isForm = body instanceof FormData;
  let status: number;
  let text: string;
  try {
    const response = await fetch(
      `${API_BASE_URL}${path}${buildQuery(params)}`,
      {
        method,
        headers: {
          Accept: 'application/json',
          // fetch sets the type and boundary of a form itself.
          ...(body === undefined || isForm
            ? {}
            : { 'Content-Type': 'application/json' }),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body:
          body === undefined || isForm
            ? (body as FormData | undefined)
            : JSON.stringify(body),
        signal: controller.signal,
      },
    );
    status = response.status;
    text = await response.text();
    setOnline(true);
  } catch {
    // A slow answer that was given up on is not a lost connection.
    if (!controller.signal.aborted) {
      setOnline(false);
    }
    throw new ApiError(
      0,
      'Could not reach the server. Check your internet connection.',
    );
  } finally {
    clearTimeout(timer);
  }

  let data: any = null;
  let isJson = true;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      isJson = false;
    }
  }
  if (status < 200 || status >= 300) {
    throw new ApiError(status, messageFromBody(status, data));
  }
  if (!isJson) {
    // nginx answers unknown paths with the web app's index.html and a 200.
    throw new ApiError(status, 'The server sent an unexpected response.');
  }
  return data;
}

const isStatus = (error: unknown, ...statuses: number[]) =>
  error instanceof ApiError && statuses.includes(error.status);

/** One refresh at a time, shared by every request that hit a 401 together. */
function refreshTokens(current: Tokens): Promise<Tokens> {
  if (!refreshing) {
    const attempt: Promise<Tokens> = send('/api/v1/auth/refresh', {
      method: 'POST',
      body: { refresh_token: current.refresh_token },
    })
      .then(result => {
        const next: Tokens = {
          access_token: result.data.access_token,
          refresh_token: result.data.refresh_token,
        };
        // Skip if the user logged out, or in again, while this was running.
        if (tokens === current) {
          tokens = next;
          onTokensRenewed(next);
        }
        return next;
      })
      .catch(error => {
        // Only a refused token ends the session; being offline does not.
        if (tokens === current && isStatus(error, 401, 403, 422)) {
          tokens = null;
          onSessionExpired();
        }
        throw error;
      })
      .finally(() => {
        if (refreshing === attempt) {
          refreshing = null;
        }
      });
    refreshing = attempt;
  }
  return refreshing;
}

/** Runs a call with the access token, renewing it once if it has expired. */
export async function withToken<T>(
  run: (accessToken: string) => Promise<T>,
): Promise<T> {
  const used = tokens;
  if (!used) {
    throw new ApiError(401, 'Please log in again.');
  }
  try {
    return await run(used.access_token);
  } catch (error) {
    if (!isStatus(error, 401)) {
      throw error;
    }
    if (!tokens) {
      throw new ApiError(401, 'Please log in again.');
    }
    // Another request may already have renewed the token.
    const next = tokens === used ? await refreshTokens(used) : tokens;
    return run(next.access_token);
  }
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  return options.auth === false
    ? send(path, options)
    : withToken(accessToken => send(path, options, accessToken));
}
