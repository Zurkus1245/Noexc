import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { TodayScreen } from './TodayScreen';

// Coach-linked clients see the coach plan here; the own-week behaviour is covered in TodayOwnWeek.test.tsx.
jest.mock('../hooks/useHasCoach', () => ({ useHasCoach: () => true }));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const mockPush = jest.fn();
const mockLogId = '77777777-7777-4777-8777-777777777777';
jest.mock('expo-crypto', () => ({ randomUUID: () => mockLogId }));
jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ navigate: jest.fn(), push: mockPush }),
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
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const exercise = (name: string, index: number) => ({
  key: `5555555${index}-5555-4555-8555-555555555555`,
  name,
  sets: 3,
  repsMin: 5,
  repsMax: 8,
  weightKg: null,
  restSec: null,
  note: null,
});
const todayWorkout = {
  id: ENTRY_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  coachId: USER_ID,
  date: TODAY,
  workoutKey: WORKOUT_KEY,
  blockTitle: 'Strength block',
  workout: {
    key: WORKOUT_KEY,
    title: 'Leg day',
    exercises: [exercise('Back squat', 1), exercise('Romanian deadlift', 2), exercise('Leg press', 3), exercise('Calf raise', 4)],
  },
  dayStatus: 'not_marked',
  log: null,
};

const bodyPage = (items: unknown[]) => ({ body: { items, nextCursor: null } });

// The weight card reads the body list; a second entry on an earlier date supplies the latest weight.
const bodyItems = [
  { date: TODAY, weightKg: null, ...noMeasures, waistCm: 80, updatedAt: NOW.toISOString() },
  { date: '2026-11-10', weightKg: 72.5, ...noMeasures, updatedAt: NOW.toISOString() },
];

const handler = (calendarItems: unknown[]) => (request: RecordedRequest) => {
  if (request.path === '/v1/me') return { body: profile };
  if (request.path.startsWith('/v1/client/calendar')) return { body: { items: calendarItems } };
  if (request.path.startsWith('/v1/client/nutrition')) {
    return { body: { targets: [target], autoTarget: null, ownTarget: null, days: [], entries: [entry('11111111-1111-4111-8111-1111111111aa', 450), entry('11111111-1111-4111-8111-1111111111bb', 300)], minKcalWarning: null } };
  }
  if (request.method === 'PUT' && request.path === `/v1/client/body/${TODAY}`) {
    return { body: { date: TODAY, ...(request.body as object), updatedAt: NOW.toISOString() } };
  }
  return bodyPage(bodyItems);
};

describe('client TodayScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
    mockPush.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it('compares food with the automatic norm when there is no coach target', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path.startsWith('/v1/client/calendar')) return { body: { items: [] } };
      if (request.path.startsWith('/v1/client/nutrition')) {
        return { body: { targets: [], days: [], entries: [], minKcalWarning: null, ownTarget: null, autoTarget: { kcal: 1630, proteinG: 141, fatG: 63, carbsG: 125, text: null } } };
      }
      return { body: { items: [], nextCursor: null } };
    });
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('0 / 1630 kcal')).toBeTruthy();
  });

  it('greets by name and shows no workout, food eaten against the target and the latest known weight', async () => {
    stubFetch(handler([]));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('Anna, hi')).toBeTruthy();
    expect(await screen.findByText('No workout yet')).toBeTruthy();
    expect(await screen.findByText('0 of 0 this week')).toBeTruthy();
    expect(await screen.findByText('750 / 2000 kcal')).toBeTruthy();
    expect(await screen.findByText('72.5 kg')).toBeTruthy();
  });

  it('previews the first three exercises of the chosen day and starts the workout from the card', async () => {
    const requests = stubFetch((request) => {
      if (request.method === 'POST' && request.path === '/v1/client/workout-logs') {
        const log = {
          id: (request.body as { id: string }).id,
          linkId: USER_ID,
          clientId: CLIENT_ID,
          calendarEntryId: ENTRY_ID,
          date: TODAY,
          workoutKey: WORKOUT_KEY,
          planVersion: 1,
          blockTitle: 'Strength block',
          workout: todayWorkout.workout,
          status: 'in_progress',
          sets: [],
          report: null,
          summary: { totalSets: 0, plannedSets: 12, volumeKg: 0 },
          startedAt: NOW.toISOString(),
          completedAt: null,
          planChangedSince: false,
          records: [],
        };
        return { status: 201, body: log };
      }
      return handler([todayWorkout])(request);
    });
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('Leg day')).toBeTruthy();
    expect(screen.getByText('4 ex.')).toBeTruthy();
    expect(screen.getByText('Back squat · 3×5–8')).toBeTruthy();
    expect(screen.getByText('Leg press · 3×5–8')).toBeTruthy();
    expect(screen.queryByText('Calf raise · 3×5–8')).toBeNull();
    expect(screen.getByText('+ 1 more')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/workout/${mockLogId}`));
    expect(requests.find((request) => request.method === 'POST')?.body).toMatchObject({ id: mockLogId, calendarEntryId: ENTRY_ID });
  });

  it('logs today\x27s weight from a sheet that keeps the other measurements of the day', async () => {
    const requests = stubFetch(handler([]));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Log' }));
    expect(await screen.findByText('Log weight')).toBeTruthy();
    expect(screen.getByText('Best in the morning, before breakfast. The trend matters more than one number.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'More weight' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByText('Log weight')).toBeNull());
    const save = requests.find((request) => request.method === 'PUT');
    expect(save?.path).toBe(`/v1/client/body/${TODAY}`);
    expect(save?.body).toEqual({ weightKg: 72.6, waistCm: 80, chestCm: null, hipsCm: null, bicepsCm: null });
  });
});
