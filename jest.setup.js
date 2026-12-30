/* eslint-env jest */
jest.mock('react-native-keychain', () => {
  // One entry per service, as on a phone.
  const stored = new Map();
  return {
    ACCESSIBLE: { AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlock' },
    setGenericPassword: jest.fn(async (username, password, options) => {
      stored.set(options.service, { username, password });
      return true;
    }),
    getGenericPassword: jest.fn(
      async options => stored.get(options.service) ?? false,
    ),
    resetGenericPassword: jest.fn(async options =>
      stored.delete(options.service),
    ),
  };
});

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    requestPermission: jest.fn(async () => ({ authorizationStatus: 1 })),
    setNotificationConfig: jest.fn(async () => {}),
    createChannel: jest.fn(async channel => channel.id),
    createTriggerNotification: jest.fn(async () => ''),
    cancelTriggerNotifications: jest.fn(async () => {}),
  },
  AndroidImportance: { HIGH: 4 },
  AuthorizationStatus: { AUTHORIZED: 1 },
  TriggerType: { TIMESTAMP: 0 },
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  ...require('react-native-safe-area-context/jest/mock').default,
}));

jest.mock('@react-native-clipboard/clipboard', () => ({
  __esModule: true,
  default: { setString: jest.fn() },
}));

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  types: { pdf: 'pdf', doc: 'doc', docx: 'docx' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: error => 'code' in error,
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: { dirs: { CacheDir: '/cache' }, unlink: jest.fn(async () => {}) },
  },
}));

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(),
  getToken: jest.fn(async () => 'test-token'),
  onMessage: jest.fn(() => () => {}),
  onNotificationOpenedApp: jest.fn(() => () => {}),
  getInitialNotification: jest.fn(async () => null),
  onTokenRefresh: jest.fn(() => () => {}),
  deleteToken: jest.fn(async () => {}),
}));
