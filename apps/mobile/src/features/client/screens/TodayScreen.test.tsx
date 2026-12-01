import { screen } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { TodayScreen } from './TodayScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ navigate: jest.fn(), push: jest.fn() }),
}));

const NOW = new Date('2026-11-18T12:00:00.000Z');
const TODAY = '2026-11-18';
const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z' };
const target = {
  linkId: USER_ID,
  clientId: CLIENT_ID,
  version: 1,
  content: { kcal: 2000, proteinG: 150, fatG: 70, carbsG: 200, text: null },
  updatedAt: '2026-11-10T10:00:00.000Z',
  minKcalWarning: null,
};
const entry = (id: string, kcal: number) => ({
  id,
  date: TODAY,
  source: 'user',
  foodId: id,
  name: 'Food',
  brand: null,
  per100: { kcal, proteinG: 0, fatG: 0, carbsG: 0 },
  grams: 100,
  totals: { kcal, proteinG: 0, fatG: 0, carbsG: 0 },
  createdAt: NOW.toISOString(),
});
const noMeasures = { waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null };

describe('client TodayScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => jest.useRealTimers());

  it('shows no workout, food eaten against the target and the latest known weight', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path.startsWith('/v1/client/calendar')) return { body: { items: [] } };
      if (request.path.startsWith('/v1/client/nutrition')) {
        return { body: { targets: [target], days: [], entries: [entry('11111111-1111-4111-8111-1111111111aa', 450), entry('11111111-1111-4111-8111-1111111111bb', 300)], minKcalWarning: null } };
      }
      return {
        body: {
          items: [
            { date: TODAY, weightKg: null, ...noMeasures, waistCm: 80, updatedAt: NOW.toISOString() },
            { date: '2026-11-10', weightKg: 72.5, ...noMeasures, updatedAt: NOW.toISOString() },
          ],
          nextCursor: null,
        },
      };
    });
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('No workouts on this day')).toBeTruthy();
    expect(await screen.findByText('0 of 0 this week')).toBeTruthy();
    expect(await screen.findByText('750 / 2000 kcal')).toBeTruthy();
    expect(await screen.findByText('72.5 kg')).toBeTruthy();
  });
});
