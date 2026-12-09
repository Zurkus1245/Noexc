import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { EXERCISE_LIBRARY } from '@noexcuse/domain';
import { CLIENT_ID, USER_ID, problem, renderWithApi, signInTestSession, stubFetch, type RecordedRequest, type StubResponse } from '../../../shared/test/api-harness';
import { WorkoutBuilderScreen } from './WorkoutBuilderScreen';

const DATE = '2026-12-02';
const NOW = new Date('2026-12-03T12:00:00.000Z');
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const ENTRY_ID = '33333333-3333-4333-8333-333333333333';
const LINK_ID = '77777777-7777-4777-8777-777777777777';
const LOG_REF = { id: '66666666-6666-4666-8666-666666666666', status: 'in_progress' };
const SQUAT = EXERCISE_LIBRARY[0]?.name ?? '';
const PRESS = EXERCISE_LIBRARY[10]?.name ?? '';
const PLANK = 'Планка, сек';

let mockParams: { date?: string } = { date: DATE };
let mockBlocked: (() => void) | undefined;
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: mockReplace, back: mockBack }),
  // The guard: the screen hands its "leave" callback here; the test calls it as the system back would.
  usePreventRemove: (prevent: boolean, callback: () => void) => {
    mockBlocked = prevent ? callback : undefined;
    return () => {
      mockBlocked = undefined;
    };
  },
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
const survey = {
  birthDate: '1995-05-10',
  sex: 'female',
  heightCm: 170,
  goal: 'strength',
  level: 'mid',
  trainingDays: [1, 3, 5],
  trainingTime: '18:00',
};
const exercise = { key: EXERCISE_KEY, name: 'Back squat', sets: 4, repsMin: 5, repsMax: 5, weightKg: 100, restSec: null, note: null };
const ownEntry = (patch: Record<string, unknown> = {}) => ({
  id: ENTRY_ID,
  linkId: null,
  clientId: CLIENT_ID,
  coachId: null,
  date: DATE,
  workoutKey: WORKOUT_KEY,
  blockTitle: 'Own workouts',
  workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise] },
  dayStatus: 'not_marked',
  log: null,
  ...patch,
});
const activeLink = { id: LINK_ID, coachId: USER_ID, coachDisplayName: 'Coach', coachSpecializations: [], status: 'active', createdAt: '2026-11-02T10:00:00.000Z' };

interface Backend {
  readonly day?: unknown[];
  readonly week?: unknown[];
  readonly links?: unknown[];
  readonly schedule?: (request: RecordedRequest) => StubResponse;
}

// Answers the screen's reads; the schedule write is the only one a test may change.
const backend = ({ day = [], week = [], links = [], schedule = () => ({ status: 201, body: { items: [] } }) }: Backend) =>
  (request: RecordedRequest): StubResponse => {
    if (request.path === '/v1/me') return { body: profile };
    if (request.path === '/v1/me/survey') return { body: survey };
    if (request.path === '/v1/client/links') return { body: { items: links, nextCursor: null } };
    if (request.path === '/v1/client/calendar' && request.method === 'GET') {
      return { body: { items: request.query.from === request.query.to ? day : week } };
    }
    if (request.path === '/v1/client/calendar/schedule') return schedule(request);
    return { status: 404, body: problem(404, 'NOT_FOUND') };
  };

const pressFirst = async (name: string) => {
  const [first] = screen.getAllByRole('button', { name });
  if (first === undefined) throw new Error(`no button ${name}`);
  await fireEvent.press(first);
};

const schedulePosts = (requests: RecordedRequest[]) => requests.filter((request) => request.path === '/v1/client/calendar/schedule');

describe('WorkoutBuilderScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
    mockParams = { date: DATE };
    mockBlocked = undefined;
    mockReplace.mockClear();
    mockBack.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('prefills the own workout of the day', async () => {
    stubFetch(backend({ day: [ownEntry()] }));
    await renderWithApi(<WorkoutBuilderScreen />);

    expect(await screen.findByDisplayValue('Leg day')).toBeTruthy();
    expect(screen.getByText('Back squat')).toBeTruthy();
    expect(screen.getByDisplayValue('4')).toBeTruthy();
    expect(screen.getByDisplayValue('100')).toBeTruthy();
  });

  it('starts empty under the default title when the day has no own workout', async () => {
    stubFetch(backend({ day: [ownEntry({ linkId: LINK_ID })] }));
    await renderWithApi(<WorkoutBuilderScreen />);

    expect(await screen.findByDisplayValue('My workout')).toBeTruthy();
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
  });

  it('saves one day with new workout and exercise keys, leaving the other days alone', async () => {
    const requests = stubFetch(backend({ day: [ownEntry()] }));
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Save for Wednesday' }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(client)/(tabs)/today'));
    const [post] = schedulePosts(requests);
    const body = post?.body as { blockTitle: string; workouts: { key: string; title: string; exercises: { key: string }[] }[]; days: unknown[] };
    expect(body.blockTitle).toBe('Own workouts');
    expect(body.workouts[0]?.key).not.toBe(WORKOUT_KEY);
    expect(body.workouts[0]?.exercises[0]?.key).not.toBe(EXERCISE_KEY);
    expect(body.days).toEqual([expect.objectContaining({ date: DATE, workoutKey: body.workouts[0]?.key })]);
    expect(post?.idempotencyKey).toEqual(expect.any(String));
  });

  it('saves every open training day of the week when asked', async () => {
    const requests = stubFetch(backend({ day: [ownEntry()] }));
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Every day of the week' }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    const [post] = schedulePosts(requests);
    expect((post?.body as { days: { date: string }[] }).days.map((day) => day.date)).toEqual([DATE, '2026-12-04']);
  });

  it('leaves logged own days out of an every-day save', async () => {
    const requests = stubFetch(backend({ day: [ownEntry()], week: [ownEntry({ date: '2026-12-04', log: LOG_REF })] }));
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Every day of the week' }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    const [post] = schedulePosts(requests);
    expect((post?.body as { days: { date: string }[] }).days.map((day) => day.date)).toEqual([DATE]);
  });

  it('keeps the content after a failed save and repeats the same request on retry', async () => {
    let attempt = 0;
    const requests = stubFetch(
      backend({
        day: [ownEntry()],
        schedule: () => {
          attempt += 1;
          return attempt === 1 ? { status: 500, body: problem(500, 'INTERNAL') } : { status: 201, body: { items: [] } };
        },
      }),
    );
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'Save for Wednesday' }));
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy();
    expect(screen.getByDisplayValue('Leg day')).toBeTruthy();
    expect(screen.getByText('Back squat')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Save for Wednesday' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    const [first, second] = schedulePosts(requests);
    expect(second?.body).toEqual(first?.body);
  });

  it('steps sets, reps, weight and rest with the contract steps', async () => {
    stubFetch(backend({ day: [ownEntry()] }));
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'More sets' }));
    // Sets and reps both read 5 after the step (4 → 5 sets, prefilled reps 5).
    expect(screen.getAllByDisplayValue('5')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: 'More kg' }));
    expect(screen.getByDisplayValue('102.5')).toBeTruthy();
  });

  it('keeps an empty weight empty when lowered and shows a dash', async () => {
    stubFetch(backend({}));
    await renderWithApi(<WorkoutBuilderScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Exercise' }));
    await fireEvent.press(screen.getByText(SQUAT));

    expect(screen.getByDisplayValue('—')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Less kg' }));
    expect(screen.getByDisplayValue('—')).toBeTruthy();
  });

  it('adds a timed exercise with reps in seconds, moved by 5', async () => {
    stubFetch(backend({}));
    await renderWithApi(<WorkoutBuilderScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Exercise' }));
    await fireEvent.press(screen.getByText(PLANK));

    expect(screen.getByText('seconds')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'More seconds' }));
    expect(screen.getByDisplayValue('15')).toBeTruthy();
  });

  it('saves a weight typed with a comma, and drops a value the plan would refuse', async () => {
    const requests = stubFetch(backend({ day: [ownEntry()] }));
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    const weight = screen.getByLabelText('kg');
    await fireEvent.changeText(weight, '102,5');
    await fireEvent.changeText(screen.getByLabelText('sets'), '0');
    await fireEvent(screen.getByLabelText('sets'), 'blur');

    expect(screen.getByDisplayValue('4')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save for Wednesday' }));
    await waitFor(() => expect(schedulePosts(requests)).toHaveLength(1));
    const body = schedulePosts(requests)[0]?.body as { workouts: { exercises: { sets: number; weightKg: number }[] }[] };
    expect(body.workouts[0]?.exercises[0]).toMatchObject({ sets: 4, weightKg: 102.5 });
  });

  it('reorders and deletes exercises', async () => {
    stubFetch(backend({}));
    await renderWithApi(<WorkoutBuilderScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Exercise' }));
    await fireEvent.press(screen.getByText(SQUAT));
    await fireEvent.press(screen.getByRole('button', { name: 'Exercise' }));
    await fireEvent.press(screen.getByText(PRESS));

    const order = () => screen.getAllByText(new RegExp(`^(${SQUAT}|${PRESS})$`)).map((node) => node.props.children);
    expect(order()).toEqual([SQUAT, PRESS]);
    await pressFirst('Move down');
    expect(order()).toEqual([PRESS, SQUAT]);

    await pressFirst('Remove exercise');
    expect(screen.queryByText(PRESS)).toBeNull();
    expect(screen.getByText(SQUAT)).toBeTruthy();
  });

  it('marks library exercises already in the workout', async () => {
    stubFetch(backend({}));
    await renderWithApi(<WorkoutBuilderScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Exercise' }));
    await fireEvent.press(screen.getByText(SQUAT));

    await fireEvent.press(screen.getByRole('button', { name: 'Exercise' }));
    expect(screen.getByText('Add exercise')).toBeTruthy();
    expect(screen.getByText('already added')).toBeTruthy();
  });

  it('adds a typed exercise that is not in the library and resolves a typed library name to it', async () => {
    stubFetch(backend({}));
    await renderWithApi(<WorkoutBuilderScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Exercise' }));

    await fireEvent.changeText(screen.getByLabelText('Exercise name'), `  ${SQUAT.toUpperCase()} `);
    expect(screen.queryByText(/^Add “/)).toBeNull();
    expect(screen.getByText(SQUAT)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Exercise name'), '  Жим   Арнольда ');
    await fireEvent.press(screen.getByText('Add “Жим Арнольда”'));
    expect(screen.queryByText('Exercise name')).toBeNull();
    expect(screen.getByText('Жим Арнольда')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Exercise' }));
    await fireEvent.changeText(screen.getByLabelText('Exercise name'), 'жим арнольда');
    expect(screen.getByText('already added')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add “жим арнольда”'));
    expect(screen.getAllByText(/^Жим Арнольда$/)).toHaveLength(1);
  });

  it('asks before leaving with unsaved changes and stays or leaves on the answer', async () => {
    stubFetch(backend({ day: [ownEntry()] }));
    await renderWithApi(<WorkoutBuilderScreen />);
    await screen.findByDisplayValue('Leg day');

    await fireEvent.press(screen.getByRole('button', { name: 'More sets' }));
    await act(async () => {
      mockBlocked?.();
    });
    expect(await screen.findByText('Leave without saving?')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Stay' }));
    expect(mockBack).not.toHaveBeenCalled();

    await act(async () => {
      mockBlocked?.();
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Leave' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('closes the builder for a client with a coach', async () => {
    stubFetch(backend({ day: [ownEntry()], links: [activeLink] }));
    await renderWithApi(<WorkoutBuilderScreen />);

    expect(await screen.findByText('Your coach leads the plan. Ask them to change it.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Exercise' })).toBeNull();
  });

  it('shows "No such day" for an invalid date', async () => {
    mockParams = { date: '2026-02-31' };
    stubFetch(backend({}));
    await renderWithApi(<WorkoutBuilderScreen />);

    expect(await screen.findByText('No such day')).toBeTruthy();
  });
});
