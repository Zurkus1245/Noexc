import { screen } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { WorkoutScreen } from './WorkoutScreen';

const LOG_ID = '66666666-6666-4666-8666-666666666666';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-11-18T12:00:00.000Z');

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ logId: '66666666-6666-4666-8666-666666666666' }),
}));

const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z' };

const exercise = {
  key: EXERCISE_KEY,
  name: 'Back squat',
  sets: 1,
  repsMin: 5,
  repsMax: 8,
  weightKg: 100,
  restSec: null,
  note: null,
};

const log = (patch: Record<string, unknown> = {}) => ({
  id: LOG_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  calendarEntryId: ENTRY_ID,
  date: '2026-11-18',
  workoutKey: WORKOUT_KEY,
  planVersion: 1,
  blockTitle: 'Strength',
  workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise] },
  status: 'in_progress',
  sets: [],
  report: null,
  summary: { totalSets: 0, plannedSets: 1, volumeKg: 0 },
  startedAt: '2026-11-18T11:00:00.000Z',
  completedAt: null,
  planChangedSince: false,
  records: [],
  ...patch,
});

const strengthBody = {
  exercises: [
    {
      name: 'back squat',
      points: [{ date: '2026-11-18', oneRepMaxKg: 116.7, weightKg: 100, reps: 5 }],
      best: { date: '2026-11-18', oneRepMaxKg: 116.7, weightKg: 100, reps: 5 },
    },
  ],
};

describe('WorkoutScreen records', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const serve = (workoutLog: unknown) =>
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path === '/v1/client/progress/strength') return { body: strengthBody };
      return { body: workoutLog };
    });

  it('shows the record of an exercise next to its name during the workout', async () => {
    serve(log());
    await renderWithApi(<WorkoutScreen />);

    expect(await screen.findByText('record 116.7 kg')).toBeTruthy();
    expect(screen.queryByText('New record')).toBeNull();
  });

  it('shows the records of a completed workout as the server reports them', async () => {
    serve(
      log({
        status: 'completed',
        completedAt: '2026-11-18T11:40:00.000Z',
        report: { rpe: null, wellbeing: null, comment: null },
        sets: [{ id: '77777777-7777-4777-8777-777777777777', exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 5, weightKg: 100, loggedAt: '2026-11-18T11:30:00.000Z' }],
        summary: { totalSets: 1, plannedSets: 1, volumeKg: 500 },
        records: [{ exerciseKey: EXERCISE_KEY, oneRepMaxKg: 116.7 }],
      }),
    );
    await renderWithApi(<WorkoutScreen />);

    expect(await screen.findByText('New record')).toBeTruthy();
    expect(screen.getByText('Back squat · 116.7 kg')).toBeTruthy();
  });
});
