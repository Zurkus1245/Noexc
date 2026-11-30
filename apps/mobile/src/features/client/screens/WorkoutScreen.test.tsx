import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  CLIENT_ID,
  USER_ID,
  problem,
  renderWithApi,
  signInTestSession,
  stubFetch,
  type RecordedRequest,
  type StubResponse,
} from '../../../shared/test/api-harness';
import { WorkoutScreen } from './WorkoutScreen';

const LOG_ID = '66666666-6666-4666-8666-666666666666';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-11-18T12:00:00.000Z');
const LOG_PATH = `/v1/client/workout-logs/${LOG_ID}`;

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ logId: '66666666-6666-4666-8666-666666666666' }),
}));

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: () => {
      counter += 1;
      return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    },
  };
});

const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z' };

// One exercise with one planned set and no rest, so a saved set does not start a timer.
const log = (patch: Record<string, unknown> = {}) => ({
  id: LOG_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  calendarEntryId: ENTRY_ID,
  date: '2026-11-18',
  workoutKey: WORKOUT_KEY,
  planVersion: 3,
  blockTitle: 'Strength',
  workout: {
    key: WORKOUT_KEY,
    title: 'Leg day',
    exercises: [{ key: EXERCISE_KEY, name: 'Back squat', sets: 1, repsMin: 5, repsMax: 8, weightKg: 100, restSec: 0, note: null }],
  },
  status: 'in_progress',
  sets: [],
  report: null,
  summary: { totalSets: 0, plannedSets: 1, volumeKg: 0 },
  startedAt: '2026-11-18T11:00:00.000Z',
  completedAt: null,
  planChangedSince: false,
  ...patch,
});

const savedSet = (request: RecordedRequest) => ({
  id: request.path.split('/').at(-1),
  ...(request.body as object),
  loggedAt: '2026-11-18T11:05:00.000Z',
});

function serve(onSet: (request: RecordedRequest) => StubResponse, onComplete?: (request: RecordedRequest) => StubResponse) {
  return stubFetch((request) => {
    if (request.path === '/v1/me') return { body: profile };
    if (request.method === 'PUT') return onSet(request);
    if (request.method === 'POST' && onComplete !== undefined) return onComplete(request);
    return { body: log() };
  });
}

describe('WorkoutScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('prefills the plan, saves the set, and shows Saved only after the server answered', async () => {
    const requests = serve((request) => ({ body: savedSet(request) }));
    await renderWithApi(<WorkoutScreen />);

    expect(await screen.findByText('Leg day')).toBeTruthy();
    expect(screen.getByText('Strength · Plan version 3')).toBeTruthy();
    expect(screen.queryByText('Saved')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Weight, kg'), '62,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Set done' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    const put = requests.find((request) => request.method === 'PUT');
    expect(put?.path).toMatch(new RegExp(`^${LOG_PATH}/sets/`));
    expect(put?.body).toEqual({ exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 8, weightKg: 62.5 });
  });

  it('shows Not sent on a failed set and retries with the same set id', async () => {
    let attempt = 0;
    const requests = serve((request) => {
      attempt += 1;
      return attempt === 1 ? { status: 500, body: problem(500, 'INTERNAL') } : { body: savedSet(request) };
    });
    await renderWithApi(<WorkoutScreen />);
    await screen.findByText('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Set done' }));
    expect(await screen.findByText('Not sent')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    const puts = requests.filter((request) => request.method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(puts[1]?.path).toBe(puts[0]?.path);
  });

  it('refuses reps out of range without sending', async () => {
    const requests = serve((request) => ({ body: savedSet(request) }));
    await renderWithApi(<WorkoutScreen />);
    await screen.findByText('Leg day');

    await fireEvent.changeText(screen.getByLabelText('Reps'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Set done' }));

    expect(await screen.findByText('Enter 0 to 999')).toBeTruthy();
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });

  it('says the link is unavailable when a write answers NOT_FOUND, and never shows Saved', async () => {
    serve(() => ({ status: 404, body: problem(404, 'NOT_FOUND') }));
    await renderWithApi(<WorkoutScreen />);
    await screen.findByText('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Set done' }));

    expect(await screen.findByText('Your coach link is unavailable. Nothing was saved.')).toBeTruthy();
    expect(screen.queryByText('Saved')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set done' })).toBeNull();
  });

  it('completes with the report and shows the saved summary from the server', async () => {
    const set = { id: '00000000-0000-4000-8000-000000000099', exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 8, weightKg: 100, loggedAt: '2026-11-18T11:05:00.000Z' };
    const requests = stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'POST') {
        return {
          body: log({
            status: 'completed',
            sets: [set],
            report: request.body,
            completedAt: '2026-11-18T11:30:00.000Z',
            summary: { totalSets: 1, plannedSets: 1, volumeKg: 800 },
          }),
        };
      }
      return { body: log({ sets: [set], summary: { totalSets: 1, plannedSets: 1, volumeKg: 800 } }) };
    });
    await renderWithApi(<WorkoutScreen />);
    await screen.findByText('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Finish workout' }));
    await fireEvent.press(screen.getByRole('button', { name: '8' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Good' }));
    expect(screen.queryByText('Workout saved')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Send and finish' }));

    expect(await screen.findByText('Workout saved')).toBeTruthy();
    expect(screen.getByText('1 of 1 sets · 800 kg')).toBeTruthy();
    const complete = requests.find((request) => request.method === 'POST');
    expect(complete?.path).toBe(`${LOG_PATH}/complete`);
    expect(complete?.body).toEqual({ rpe: 8, wellbeing: 'good', comment: null });
    expect(complete?.idempotencyKey).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Finish workout' })).toBeNull());
  });
});
