import { waitFor } from '@testing-library/react-native';
import { USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { cancelReminders, scheduleReminders } from '../../../shared/reminders/notifier';
import { WorkoutReminders } from './WorkoutReminders';

const ZONE = 'Europe/Moscow';
const profile = (reminderEnabled: boolean) => ({ id: USER_ID, role: 'client', displayName: 'Anna', timezone: ZONE, createdAt: '2026-11-02T10:00:00.000Z', showStreak: true, reminderEnabled });
const survey = { birthDate: '1996-06-01', sex: 'male', heightCm: 180, goal: 'keep', level: 'mid', trainingDays: [1, 3], trainingTime: '18:00' };
const entry = (date: string) => ({
  id: '11111111-1111-4111-8111-111111111111',
  linkId: null,
  clientId: USER_ID,
  coachId: null,
  date,
  workoutKey: '33333333-3333-4333-8333-333333333333',
  blockTitle: null,
  workout: null,
  dayStatus: 'not_marked',
  log: null,
});

const stub = (reminderEnabled: boolean) =>
  stubFetch((request) => {
    if (request.path === '/v1/me') return { body: profile(reminderEnabled) };
    if (request.path === '/v1/me/survey') return { body: survey };
    return { body: { items: [entry('2026-12-09')] } };
  });

describe('WorkoutReminders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: new Date('2026-12-08T09:00:00.000Z'), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
    signInTestSession();
  });
  afterEach(() => jest.useRealTimers());

  it('schedules an hour before the training time on planned dates', async () => {
    stub(true);
    await renderWithApi(<WorkoutReminders />);

    await waitFor(() => expect(scheduleReminders).toHaveBeenCalledWith([new Date('2026-12-09T14:00:00.000Z')]));
    expect(cancelReminders).not.toHaveBeenCalled();
  });

  it('cancels every reminder while the switch is off and reads no calendar', async () => {
    const requests = stub(false);
    await renderWithApi(<WorkoutReminders />);

    await waitFor(() => expect(cancelReminders).toHaveBeenCalled());
    expect(scheduleReminders).not.toHaveBeenCalled();
    expect(requests.some((request) => request.path.includes('calendar'))).toBe(false);
  });
});
