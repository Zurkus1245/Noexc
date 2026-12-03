import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { CalendarScreen } from './CalendarScreen';

// Coach-linked clients see the coach plan here; the own-week behaviour is covered in TodayOwnWeek.test.tsx.
jest.mock('../hooks/useHasCoach', () => ({ useHasCoach: () => true }));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockUuids = ['77777777-7777-4777-8777-777777777777', '88888888-8888-4888-8888-888888888888'];
let mockUuidCall = 0;

jest.mock('expo-crypto', () => ({ randomUUID: () => mockUuids[mockUuidCall++ % mockUuids.length] }));

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
}));

// Wednesday of the week 2026-11-16 .. 2026-11-22 in Europe/Berlin.
const NOW = new Date('2026-11-18T12:00:00.000Z');
const WEEK_FROM = '2026-11-16';
const WEEK_TO = '2026-11-22';
const NEXT_FROM = '2026-11-23';
const NEXT_TO = '2026-11-29';
const CALENDAR_PATH = '/v1/client/calendar';
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const BLOCK_TITLE = 'Strength block';
const WORKOUT_TITLE = 'Leg day';
const EXERCISE_NAME = 'Back squat';
const NO_WORKOUT = 'No workout yet';
const NEXT_WEEK_LABEL = 'Next week';

const profile = {
  id: USER_ID,
  role: 'client',
  displayName: 'Anna',
  timezone: 'Europe/Berlin',
  createdAt: '2026-11-02T10:00:00.000Z',
};

const entry = {
  id: ENTRY_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  coachId: USER_ID,
  date: '2026-11-18',
  workoutKey: WORKOUT_KEY,
  blockTitle: BLOCK_TITLE,
  workout: {
    key: WORKOUT_KEY,
    title: WORKOUT_TITLE,
    exercises: [
      { key: EXERCISE_KEY, name: EXERCISE_NAME, sets: 3, repsMin: 5, repsMax: 8, weightKg: 100, restSec: 180, note: null },
    ],
  },
  dayStatus: 'not_marked',
  log: null,
};

const LOG_ID = '66666666-6666-4666-8666-666666666666';

const startedLog = (id: string) => ({
  id,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  calendarEntryId: ENTRY_ID,
  date: entry.date,
  workoutKey: WORKOUT_KEY,
  planVersion: 1,
  blockTitle: BLOCK_TITLE,
  workout: entry.workout,
  status: 'in_progress',
  sets: [],
  report: null,
  summary: { totalSets: 0, plannedSets: 3, volumeKg: 0 },
  startedAt: '2026-11-18T12:00:00.000Z',
  completedAt: null,
  planChangedSince: false,
  records: [],
});

const calendarHandler = (items: unknown[]) => (request: RecordedRequest) => {
  if (request.path === '/v1/me') return { body: profile };
  return { body: { items } };
};

describe('CalendarScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => {
    jest.useRealTimers();
    mockPush.mockClear();
    mockNavigate.mockClear();
  });

  it('lists every day of "My week" with its workout, or a muted empty row', async () => {
    stubFetch(calendarHandler([entry]));
    await renderWithApi(<CalendarScreen />);

    expect(await screen.findByText('My week')).toBeTruthy();
    expect(await screen.findByText(WORKOUT_TITLE)).toBeTruthy();
    expect(screen.getAllByText(NO_WORKOUT)).toHaveLength(6);
  });

  it('starts today\x27s workout from its row and opens its log', async () => {
    const requests = stubFetch((request) => {
      if (request.method === 'POST' && request.path === '/v1/client/workout-logs') {
        const body = request.body as { id: string };
        return { status: 201, body: startedLog(body.id) };
      }
      return calendarHandler([entry])(request);
    });
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByText(WORKOUT_TITLE));

    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    const start = requests.find((request) => request.method === 'POST');
    expect(start?.body).toMatchObject({ calendarEntryId: ENTRY_ID });
    expect(start?.idempotencyKey).toBeDefined();
    expect(mockPush).toHaveBeenCalledWith(`/workout/${(start?.body as { id: string }).id}`);
  });

  it('opens the recorded log of a past workout instead of starting it', async () => {
    const past = { ...entry, date: '2026-11-17', dayStatus: 'done', log: { id: LOG_ID, status: 'completed' } };
    stubFetch(calendarHandler([past]));
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByText(WORKOUT_TITLE));
    expect(mockPush).toHaveBeenCalledWith(`/workout/${LOG_ID}`);
  });

  it('sends a workout that cannot be started from its row to the Today tab', async () => {
    const future = { ...entry, date: '2026-11-20' };
    stubFetch(calendarHandler([future]));
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByText(WORKOUT_TITLE));
    expect(mockNavigate).toHaveBeenCalledWith('/today');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('fetches the next week range when moving forward', async () => {
    const requests = stubFetch(calendarHandler([]));
    await renderWithApi(<CalendarScreen />);
    await screen.findByText('My week');

    await fireEvent.press(screen.getByRole('button', { name: NEXT_WEEK_LABEL }));

    await waitFor(() => {
      const calendarRequests = requests.filter((request) => request.path === CALENDAR_PATH);
      expect(calendarRequests.at(-1)?.query).toEqual({ from: NEXT_FROM, to: NEXT_TO });
    });
    expect(requests.find((request) => request.path === CALENDAR_PATH)?.query).toEqual({ from: WEEK_FROM, to: WEEK_TO });
  });
});
