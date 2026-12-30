import * as Keychain from 'react-native-keychain';
import type { User } from '../api/auth';
import type { Tokens } from '../api/client';

export type Session = { tokens: Tokens; user: User };

const SERVICE = 'com.b2bsalesos.session';

export async function saveSession(session: Session) {
  await Keychain.setGenericPassword('session', JSON.stringify(session), {
    service: SERVICE,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function loadSession(): Promise<Session | null> {
  try {
    const stored = await Keychain.getGenericPassword({ service: SERVICE });
    if (!stored) {
      return null;
    }
    const session = JSON.parse(stored.password);
    return session?.tokens?.access_token && session?.user ? session : null;
  } catch {
    // Unreadable (for example after a phone restore): log in again.
    return null;
  }
}

export async function clearSession() {
  await Keychain.resetGenericPassword({ service: SERVICE });
}
