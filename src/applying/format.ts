import type { Application } from '../api/applying';
import type { Classification } from '../api/opportunities';
import type { Tone } from '../theme';

export const VERDICT_META: Record<
  Classification['recommend'],
  { label: string; tone: Tone }
> = {
  apply: { label: 'Apply', tone: 'green' },
  maybe: { label: 'Maybe', tone: 'amber' },
  skip: { label: 'Skip', tone: 'red' },
};

export const METHOD_LABEL: Record<string, string> = {
  email: 'Apply by email',
  manual_platform: 'Apply by hand on the platform',
  company_form: 'Apply by hand on the company form',
};

export const APPLICATION_META: Record<
  Application['status'],
  { label: string; tone: Tone }
> = {
  sent: { label: 'Email sent', tone: 'green' },
  applied: { label: 'Applied by hand', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  dry_run: { label: 'Test, not sent', tone: 'neutral' },
};

/** Same rule as the server. */
export const isEmail = (value: string) =>
  /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(value.trim());

export function applicationProblem(form: {
  to: string;
  subject: string;
  body: string;
}) {
  if (!isEmail(form.to)) {
    return 'Enter a valid email address.';
  }
  const subject = form.subject.trim();
  if (subject.length < 3 || subject.length > 300) {
    return 'The subject must be 3 to 300 characters.';
  }
  if (form.body.trim().length < 20) {
    return 'Write a message of at least 20 characters.';
  }
  return form.body.length > 20000 ? 'The message is too long.' : null;
}

export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
