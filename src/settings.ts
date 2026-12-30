import * as Keychain from 'react-native-keychain';

/** Choices kept on this phone. Stored like the session, to need no new library. */
export type Settings = {
  reminders: boolean;
  /** Job sources that "Stop" turned off, so Resume turns on the same ones. */
  stoppedSources: string[];
};

const SERVICE = 'com.b2bsalesos.settings';
const DEFAULTS: Settings = { reminders: false, stoppedSources: [] };

export async function loadSettings(): Promise<Settings> {
  try {
    const stored = await Keychain.getGenericPassword({ service: SERVICE });
    return stored ? { ...DEFAULTS, ...JSON.parse(stored.password) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export async function saveSettings(changes: Partial<Settings>) {
  const next = { ...(await loadSettings()), ...changes };
  await Keychain.setGenericPassword('settings', JSON.stringify(next), {
    service: SERVICE,
  });
  return next;
}
