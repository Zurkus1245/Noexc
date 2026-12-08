import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, problem, renderWithApi, signInTestSession, stubFetch, type RecordedRequest, type StubResponse } from '../../../shared/test/api-harness';
import { TodayScreen } from './TodayScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const mockPush = jest.fn();
const mockNavigate = jest.fn();
let mockUuidCounter = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `00000000-0000-4000-8000-${String(++mockUuidCounter).padStart(12, '0')}` }));
jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ navigate: mockNavigate, push: mockPush }),
}));
jest.mock('../hooks/useHasCoach', () => ({ useHasCoach: () => false }));

// Wednesday 18 November 2026 in Europe/Berlin; training days Monday, Wednesday and Friday.
const NOW = new Date('2026-11-18T12:00:00.000Z');
const TODAY = '2026-11-18';
const TRAINING_DAYS = [1, 3, 5];
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const CALENDAR_PATH = '/v1/client/calendar';
const SUGGESTED_TEMPLATE = 'StrongLifts 5×5';

const profile = (showStreak: boolean) => ({
  id: USER_ID,
  role: 'client',
  displayName: 'Anna',
  timezone: 'Europe/Berlin',
  createdAt: '2026-11-02T10:00:00.000Z',
  showStreak,
});

const SURVEY = {
  birthDate: '1996-06-01',
  sex: 'female',
  heightCm: 170,
  goal: 'keep',
  level: 'mid',
  trainingDays: TRAINING_DAYS,
  trainingTime: '18:00',
};

const NUTRITION = { targets: [], autoTarget: null, ownTarget: null, days: [], entries: [], minKcalWarning: null };

const exercise = { key: '55555555-5555-4555-8555-555555555555', name: 'Back squat', sets: 3, repsMin: 5, repsMax: 5, weightKg: null, restSec: null, note: null };

const ownEntry = (date: string, extra: Record<string, unknown> = {}) => ({
  id: ENTRY_ID,
  linkId: null,
  clientId: CLIENT_ID,
  coachId: null,
  date,
  workoutKey: WORKOUT_KEY,
  blockTitle: 'Strength',
  workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise] },
  dayStatus: 'not_marked',
  log: null,
  ...extra,
});

const startedLog = (id: string) => ({
  id,
  linkId: null,
  clientId: CLIENT_ID,
  calendarEntryId: ENTRY_ID,
  date: '2026-11-20',
  workoutKey: WORKOUT_KEY,
  planVersion: 1,
  blockTitle: 'Strength',
  workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise] },
  status: 'in_progress',
  sets: [],
  report: null,
  summary: { totalSets: 0, plannedSets: 3, volumeKg: 0 },
  startedAt: NOW.toISOString(),
  completedAt: null,
  planChangedSince: false,
  records: [],
});

// Answers reads from the fixtures; `onWrite` may answer the writes first.
const respond =
  (items: unknown[], showStreak = true, onWrite?: (request: RecordedRequest) => StubResponse | undefined) =>
  (request: RecordedRequest): StubResponse => {
    const written = onWrite?.(request);
    if (written !== undefined) return written;
    if (request.path === '/v1/me') return { body: profile(showStreak) };
    if (request.path === '/v1/me/survey') return { body: SURVEY };
    if (request.path === '/v1/client/progress/streak') return { body: { streak: 3 } };
    if (request.path.startsWith(CALENDAR_PATH)) return { body: { items } };
    if (request.path.startsWith('/v1/client/nutrition')) return { body: NUTRITION };
    return { body: { items: [], nextCursor: null } };
  };

const writes = (request: RecordedRequest): StubResponse | undefined => {
  if (request.method === 'POST' && request.path === CALENDAR_PATH.concat('/schedule')) return { status: 201, body: { items: [] } };
  return undefined;
};

describe('client TodayScreen, own week', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
    mockPush.mockClear();
    mockNavigate.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it('shows the streak next to the week count when the client wants it', async () => {
    stubFetch(respond([], true));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('0 of 3 this week')).toBeTruthy();
    expect(screen.getByText('3 in a row')).toBeTruthy();
  });

  it('hides the streak when the client switched it off', async () => {
    const requests = stubFetch(respond([], false));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('0 of 3 this week')).toBeTruthy();
    expect(screen.queryByText('3 in a row')).toBeNull();
    expect(requests.some((request) => request.path === '/v1/client/progress/streak')).toBe(false);
  });

  it('offers to fill an empty week with the template for the training days', async () => {
    stubFetch(respond([]));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('The week is empty. Shall we fill it?')).toBeTruthy();
    expect(screen.getByText(/For 3 days, try/)).toBeTruthy();
  });

  it('fills the fillable week: sends the days from today on with the workouts they use', async () => {
    const requests = stubFetch(respond([], true, writes));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Fill the week' }));
    expect(await screen.findByText('Week layout')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Lay out the week' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'POST')).toBe(true));
    const post = requests.find((request) => request.method === 'POST');
    expect(post?.idempotencyKey).toBeDefined();
    expect(post?.body).toMatchObject({ blockTitle: SUGGESTED_TEMPLATE });
    // Monday is past: Wednesday and Friday get the template's workouts in turn.
    expect((post?.body as { days: { date: string }[] }).days.map((day) => day.date)).toEqual(['2026-11-18', '2026-11-20']);
    await waitFor(() => expect(screen.queryByText('Week layout')).toBeNull());
  });

  it('keeps the sheet open with the error when the week cannot be laid out', async () => {
    stubFetch(respond([], true, (request) =>
      request.method === 'POST' && request.path === '/v1/client/calendar/schedule' ? { status: 500, body: problem(500, 'INTERNAL') } : undefined,
    ));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Fill the week' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Lay out the week' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Lay out the week' })).toBeTruthy());
    expect(screen.getByText('Week layout')).toBeTruthy();
  });

  it('chooses a template for an empty training day and applies it to that day only', async () => {
    const requests = stubFetch(respond([], true, writes));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Choose a workout' }));
    expect(await screen.findByText('What are we training on Wednesday?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(SUGGESTED_TEMPLATE) }));
    await fireEvent.press(await screen.findByRole('button', { name: /^Only Wednesday/ }));

    await waitFor(() => expect(requests.some((request) => request.method === 'POST')).toBe(true));
    const post = requests.find((request) => request.method === 'POST');
    expect((post?.body as { days: { date: string }[] }).days).toEqual([expect.objectContaining({ date: TODAY })]);
    expect((post?.body as { days: unknown[] }).days).toHaveLength(1);
  });

  it('shows a rest day with the next training day and offers to add a workout to it', async () => {
    jest.setSystemTime(new Date('2026-11-17T12:00:00.000Z'));
    stubFetch(respond([]));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('Rest day')).toBeTruthy();
    expect(screen.getByText('Next: Wednesday')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a workout to this day' }));
    expect(await screen.findByText('What are we training on Tuesday?')).toBeTruthy();
  });

  it('removes an own workout from the day after confirmation', async () => {
    const requests = stubFetch(respond([ownEntry(TODAY)], true, (request) =>
      request.method === 'DELETE' ? { status: 204 } : undefined,
    ));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Workout actions' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove from this day' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'DELETE')).toBe(true));
    expect(requests.find((request) => request.method === 'DELETE')?.path).toBe(`${CALENDAR_PATH}/${ENTRY_ID}`);
  });

  it('moves a missed workout of this week to today', async () => {
    const monday = '2026-11-16';
    const requests = stubFetch(respond([ownEntry(monday, { dayStatus: 'missed' })], true, (request) =>
      request.method === 'PATCH' ? { body: ownEntry(TODAY) } : undefined,
    ));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('tab', { name: /^Monday, November 16/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Move to today' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PATCH')).toBe(true));
    const patch = requests.find((request) => request.method === 'PATCH');
    expect(patch?.path).toBe(`${CALENDAR_PATH}/${ENTRY_ID}`);
    expect(patch?.body).toEqual({ date: TODAY });
  });

  it('starts a future own workout early: moves it to today, then starts it', async () => {
    const friday = '2026-11-20';
    // As on the server: once moved, the entry is on today, so the card that started it is gone from Friday.
    let date = friday;
    const requests = stubFetch(respond([], true, (request) => {
      if (request.method === 'PATCH') {
        date = TODAY;
        return { body: ownEntry(TODAY) };
      }
      if (request.method === 'GET' && request.path === CALENDAR_PATH) return { body: { items: [ownEntry(date)] } };
      if (request.method === 'POST' && request.path === '/v1/client/workout-logs') {
        return { status: 201, body: startedLog((request.body as { id: string }).id) };
      }
      return undefined;
    }));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('tab', { name: /^Friday, November 20/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Start early' }));

    await waitFor(() => expect(requests.some((request) => request.method === 'POST')).toBe(true));
    const methods = requests.filter((request) => request.method === 'PATCH' || request.method === 'POST').map((request) => request.method);
    expect(methods).toEqual(['PATCH', 'POST']);
    expect(requests.find((request) => request.method === 'PATCH')?.body).toEqual({ date: TODAY });
    const started = requests.find((request) => request.method === 'POST')?.body as { id: string; calendarEntryId: string };
    expect(started.calendarEntryId).toBe(ENTRY_ID);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/workout/${started.id}`));
  });

  it('offers to fill the next week when no training day is left in this one', async () => {
    jest.setSystemTime(new Date('2026-11-21T12:00:00.000Z'));
    const requests = stubFetch(respond([]));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('Next week is empty. Fill it?')).toBeTruthy();
    expect(requests.some((request) => request.path === CALENDAR_PATH && request.query.from === '2026-11-23')).toBe(true);
  });

  it('hides the early start while today already has an own workout', async () => {
    stubFetch(respond([ownEntry(TODAY), { ...ownEntry('2026-11-20'), id: '66666666-6666-4666-8666-666666666666' }]));
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByRole('tab', { name: /^Friday, November 20/ }));
    // The chosen day's card and today's row in the list of other days.
    expect(await screen.findAllByText('Leg day')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Start early' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Move to today' })).toBeNull();
  });

  it('keeps the week grid requests on the displayed week', async () => {
    const requests = stubFetch(respond([]));
    await renderWithApi(<TodayScreen />);

    await screen.findByText('0 of 3 this week');
    expect(requests.filter((request) => request.path.startsWith(CALENDAR_PATH)).map((request) => request.query.from)).toContain('2026-11-16');
  });
});
