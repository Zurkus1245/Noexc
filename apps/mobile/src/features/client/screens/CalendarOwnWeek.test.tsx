import { fireEvent, screen } from '@testing-library/react-native';
import { CLIENT_ID, USER_ID, renderWithApi, signInTestSession, stubFetch, type RecordedRequest } from '../../../shared/test/api-harness';
import { CalendarScreen } from './CalendarScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const mockNavigate = jest.fn();
const mockPush = jest.fn();
let mockHasCoach: boolean | undefined = false;
jest.mock('../hooks/useHasCoach', () => ({ useHasCoach: () => mockHasCoach }));
jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => '77777777-7777-4777-8777-777777777777' }));

// Wednesday 18 November 2026; training days Monday, Wednesday and Friday.
const NOW = new Date('2026-11-18T12:00:00.000Z');
const TRAINING_DAYS = [1, 3, 5];
const COACH_PLAN = 'Plan from the coach';
const BUILD_OWN = 'Build your own workout';
const WEDNESDAY = '2026-11-18';
const FRIDAY = '2026-11-20';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const SURVEY = {
  birthDate: '1996-06-01',
  sex: 'female',
  heightCm: 170,
  goal: 'keep',
  level: 'mid',
  trainingDays: TRAINING_DAYS,
  trainingTime: '18:00',
};
const exercise = { key: '55555555-5555-4555-8555-555555555555', name: 'Back squat', sets: 3, repsMin: 5, repsMax: 5, weightKg: null, restSec: null, note: null };

const ownEntry = (id: string, date: string, log: object | null = null) => ({
  id,
  linkId: null,
  clientId: CLIENT_ID,
  coachId: null,
  date,
  workoutKey: WORKOUT_KEY,
  blockTitle: 'Strength',
  workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise] },
  dayStatus: 'not_marked',
  log,
});

const handler = (items: unknown[]) => (request: RecordedRequest) => {
  if (request.path === '/v1/me') {
    return { body: { id: USER_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z', showStreak: true } };
  }
  if (request.path === '/v1/me/survey') return { body: SURVEY };
  return { body: { items } };
};

describe('CalendarScreen, own week', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
    mockHasCoach = false;
    mockNavigate.mockClear();
  });

  afterEach(() => jest.useRealTimers());

  it('offers the builder and the templates to a solo client, without the coach plan', async () => {
    stubFetch(handler([]));
    await renderWithApi(<CalendarScreen />);

    expect(await screen.findByText(BUILD_OWN)).toBeTruthy();
    expect(screen.getByText('Templates')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Full body' })).toBeTruthy();
    expect(screen.queryByText(COACH_PLAN)).toBeNull();
  });

  it('opens the builder for the focused day, which is today in this week', async () => {
    stubFetch(handler([]));
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByText(BUILD_OWN));
    expect(mockNavigate).toHaveBeenCalledWith(`/workout-builder?date=${WEDNESDAY}`);
  });

  it('keeps the coach plan and hides the own week for a coach-linked client', async () => {
    mockHasCoach = true;
    stubFetch(handler([]));
    await renderWithApi(<CalendarScreen />);

    expect(await screen.findByText(COACH_PLAN)).toBeTruthy();
    expect(screen.queryByText(BUILD_OWN)).toBeNull();
    expect(screen.queryByText('Templates')).toBeNull();
  });

  it('says how many filled days a template replaces, and keeps the completed ones', async () => {
    stubFetch(handler([ownEntry('33333333-3333-4333-8333-333333333333', WEDNESDAY)]));
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /^StrongLifts/ }));
    expect(await screen.findByText(/Replaces 1 filled day\./)).toBeTruthy();
  });

  it('disables the layout when every day of the week is already completed', async () => {
    const log = { id: '66666666-6666-4666-8666-666666666666', status: 'completed' };
    stubFetch(handler([ownEntry('33333333-3333-4333-8333-333333333333', WEDNESDAY, log), ownEntry('33333333-3333-4333-8333-333333333334', FRIDAY, log)]));
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /^StrongLifts/ }));
    expect(await screen.findByText('Every day of this week is already completed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lay out the week' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('names the next week in the layout when this week has no training day left', async () => {
    jest.setSystemTime(new Date('2026-11-21T12:00:00.000Z'));
    stubFetch(handler([]));
    await renderWithApi(<CalendarScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /^StrongLifts/ }));
    expect(await screen.findByText('Layout for next week')).toBeTruthy();
  });
});
