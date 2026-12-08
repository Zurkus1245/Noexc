import { configure } from '@testing-library/react-native';

// Test-only API host; the real value comes from .env at build time.
process.env.EXPO_PUBLIC_API_URL = 'https://api.test';

// No native SQLite here: the app runs without the offline cache unless a suite provides a database.
jest.mock('./src/shared/offline/database', () => ({
  openOfflineDatabase: jest.fn(async () => null),
  deleteOfflineDatabase: jest.fn(async () => undefined),
}));

// No native notifications here: suites that check reminders replace this with their own mock.
jest.mock('./src/shared/reminders/notifier', () => ({
  remindersSupported: true,
  allowReminders: jest.fn(async () => true),
  cancelReminders: jest.fn(async () => undefined),
  scheduleReminders: jest.fn(async () => undefined),
}));

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

// Suites run in parallel workers; the 1s default is shorter than a loaded worker needs to render a list.
const ASYNC_UTIL_TIMEOUT_MS = 5000;
configure({ asyncUtilTimeout: ASYNC_UTIL_TIMEOUT_MS });
