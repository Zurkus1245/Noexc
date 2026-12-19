import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useApi } from '../../../shared/api/api-context';
import { useOutbox } from '../../../shared/offline/outbox-store';
import { flushOutbox } from '../outbox/outbox-sender';
import {
  CLIENT_ID,
  USER_ID,
  problem,
  renderWithApi,
  signInTestSession,
  stubFetch,
  type RecordedRequest,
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

const exercise = (patch: Record<string, unknown> = {}) => ({
  key: EXERCISE_KEY,
  name: 'Back squat',
  sets: 1,
  repsMin: 5,
  repsMax: 8,
  weightKg: 100,
  restSec: null,
  note: null,
  ...patch,
});

const log = (patch: Record<string, unknown> = {}) => ({
  id: LOG_ID,
  linkId: USER_ID,
  clientId: CLIENT_ID,
  calendarEntryId: ENTRY_ID,
  date: '2026-11-18',
  workoutKey: WORKOUT_KEY,
  planVersion: 3,
  blockTitle: 'Strength',
  workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise({ restSec: 0 })] },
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

const savedSet = (request: RecordedRequest) => ({
  id: request.path.split('/').at(-1),
  ...(request.body as object),
  loggedAt: '2026-11-18T11:05:00.000Z',
});

const checkbox = () => screen.getByRole('checkbox', { name: 'Set done' });

// Stands in for OutboxSender: sends whenever a fact is recorded; resend() is the timer's next pass.
let resend: () => Promise<boolean> = async () => false;
function SendNow() {
  const api = useApi();
  const queryClient = useQueryClient();
  const entries = useOutbox((state) => state.entries);
  resend = () => flushOutbox(api, queryClient, CLIENT_ID);
  useEffect(() => {
    void resend();
  }, [entries]);
  return null;
}

const renderWorkout = () =>
  renderWithApi(
    <>
      <WorkoutScreen />
      <SendNow />
    </>,
  );

describe('WorkoutScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
    useOutbox.setState({ entries: [], loaded: true, movedLogs: {} });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('saves the prefilled set with the stepped weight, and the check stays checked once saved', async () => {
    const kept: unknown[] = [];
    const requests = stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') {
        const set = savedSet(request);
        kept.push(set);
        return { body: set };
      }
      return { body: log({ sets: kept }) };
    });
    await renderWorkout();
    expect(await screen.findByText('Leg day')).toBeTruthy();
    expect(screen.getByText('Strength · Plan version 3')).toBeTruthy();
    expect(screen.getByText('0 of 1 sets')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Weight up' }));
    expect(screen.getByText('102.5')).toBeTruthy();
    await fireEvent.press(checkbox());

    await waitFor(() => expect(checkbox().props.accessibilityState).toEqual(expect.objectContaining({ checked: true, disabled: true })));
    const puts = requests.filter((request) => request.method === 'PUT');
    expect(puts).toHaveLength(1);
    expect(puts[0]?.path).toMatch(new RegExp(`^${LOG_PATH}/sets/`));
    expect(puts[0]?.body).toEqual({ exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 8, weightKg: 102.5, loggedAt: NOW.toISOString() });
  });

  it('shows last time under the exercise and suggests one step up when every set hit the top of the range', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      return { body: log({ previous: [{ exerciseKey: EXERCISE_KEY, date: '2026-11-15', sets: [{ reps: 8, weightKg: 100 }] }] }) };
    });
    await renderWorkout();

    expect(await screen.findByText('Last time, Nov 15: 100×8')).toBeTruthy();
    expect(screen.getByText('Every set at the top of the range — try 102.5 kg')).toBeTruthy();
  });

  it('shows last time without a hint while a set fell short of the top', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      return { body: log({ previous: [{ exerciseKey: EXERCISE_KEY, date: '2026-11-15', sets: [{ reps: 6, weightKg: 100 }] }] }) };
    });
    await renderWorkout();

    expect(await screen.findByText('Last time, Nov 15: 100×6')).toBeTruthy();
    expect(screen.queryByText(/try .* kg/)).toBeNull();
  });

  it('keeps a set the server did not answer as Not sent, checked, and resends it with the same set id', async () => {
    let attempt = 0;
    const requests = stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') {
        attempt += 1;
        return attempt === 1 ? { status: 500, body: problem(500, 'INTERNAL') } : { body: savedSet(request) };
      }
      return { body: log() };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await fireEvent.press(checkbox());
    expect(await screen.findByText('Not sent')).toBeTruthy();
    expect(checkbox().props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await waitFor(() => expect(requests.filter((request) => request.method === 'PUT')).toHaveLength(1));
    await act(() => resend());

    await waitFor(() => expect(screen.queryByText('Not sent')).toBeNull());
    const puts = requests.filter((request) => request.method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(puts[1]?.path).toBe(puts[0]?.path);
  });

  it('says the link is unavailable when a write answers NOT_FOUND, and offers to delete the set that was not saved', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { status: 404, body: problem(404, 'NOT_FOUND') };
      return { body: log() };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await fireEvent.press(checkbox());

    expect(await screen.findByText('Your coach link is unavailable. The last entry was not saved; sets sent earlier are kept.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(checkbox().props.accessibilityState).toEqual(expect.objectContaining({ checked: false })));
  });

  it('starts the exercise rest at the top only while it still has sets to do', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { body: savedSet(request) };
      return { body: log({ workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise({ sets: 2, restSec: 60 })] } }) };
    });
    await renderWorkout();
    await screen.findByText('Leg day');
    expect(screen.queryByText('Rest')).toBeNull();

    const [firstSet] = screen.getAllByRole('checkbox', { name: 'Set done' });
    if (firstSet === undefined) throw new Error('no set row');
    await fireEvent.press(firstSet);

    expect(await screen.findByText('Rest')).toBeTruthy();
    expect(screen.getByText('1:00')).toBeTruthy();
  });

  it('starts no rest after the last set, or when the exercise has no rest', async () => {
    const kept: unknown[] = [];
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') {
        const set = savedSet(request);
        kept.push(set);
        return { body: set };
      }
      return { body: log({ sets: kept, workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise({ sets: 1, restSec: 60 })] } }) };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await fireEvent.press(checkbox());

    await waitFor(() => expect(checkbox().props.accessibilityState).toEqual(expect.objectContaining({ checked: true })));
    expect(screen.queryByText('Rest')).toBeNull();
  });

  it('labels the finish button by progress and enables it after the first set', async () => {
    const logged: unknown[] = [];
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') {
        const set = savedSet(request);
        logged.push(set);
        return { body: set };
      }
      return { body: log({ sets: logged }) };
    });
    await renderWorkout();
    await screen.findByText('Leg day');
    expect(screen.getByRole('button', { name: 'Mark the first set' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );

    await fireEvent.press(checkbox());

    expect(await screen.findByRole('button', { name: 'Finish workout · 1/1' })).toBeTruthy();
  });

  it('keeps the screen and the unsent set without network, and sends it once the network is back', async () => {
    let online = true;
    stubFetch((request) => {
      if (!online) throw new TypeError('Network request failed');
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { body: savedSet(request) };
      return { body: log({ workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise({ sets: 2 })] } }) };
    });
    const { queryClient } = await renderWorkout();
    await screen.findByText('Leg day');

    online = false;
    const [firstSet] = screen.getAllByRole('checkbox', { name: 'Set done' });
    if (firstSet === undefined) throw new Error('no set row');
    await fireEvent.press(firstSet);
    expect(await screen.findByText('Not sent')).toBeTruthy();
    await act(() => queryClient.refetchQueries());

    expect(screen.getByText('Leg day')).toBeTruthy();
    expect(screen.getByText('Not sent')).toBeTruthy();
    expect(screen.getByText(/Not sent: 1\. They are sent automatically/)).toBeTruthy();

    online = true;
    await act(() => resend());
    await waitFor(() => expect(screen.queryByText('Not sent')).toBeNull());
    expect(screen.queryByText(/Not sent: /)).toBeNull();
  });

  it('counts an unsent set in the progress, so the workout can be finished without network', async () => {
    const logged = { id: '00000000-0000-4000-8000-000000000099', exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 8, weightKg: 100, loggedAt: '2026-11-18T11:05:00.000Z' };
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { status: 500, body: problem(500, 'INTERNAL') };
      return { body: log({ sets: [logged], workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise({ sets: 2 })] } }) };
    });
    await renderWorkout();
    await screen.findByRole('button', { name: 'Finish workout · 1/2' });

    const second = screen.getAllByRole('checkbox', { name: 'Set done' })[1];
    if (second === undefined) throw new Error('no second set row');
    await fireEvent.press(second);

    expect(await screen.findByRole('button', { name: 'Finish workout · 2/2' })).toBeTruthy();
    expect(screen.getByText('Not sent')).toBeTruthy();
  });

  it('shows the set another device logged instead of a retry that cannot succeed', async () => {
    const other = { id: '00000000-0000-4000-8000-000000000099', exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 6, weightKg: 90, loggedAt: '2026-11-18T11:05:00.000Z' };
    let taken = false;
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') {
        taken = true;
        return { status: 409, body: problem(409, 'VERSION_CONFLICT') };
      }
      return { body: log({ sets: taken ? [other] : [] }) };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await fireEvent.press(checkbox());

    expect(await screen.findByText('This set is already logged from another device')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('90')).toBeTruthy();
  });

  it('tells the client that the coach changed the plan during the workout', async () => {
    stubFetch((request) => (request.path === '/v1/me' ? { body: profile } : { body: log({ planChangedSince: true }) }));
    await renderWorkout();
    expect(await screen.findByText('Your coach updated the plan. This workout follows version 3.')).toBeTruthy();
  });

  it('completes with the report and shows the closed summary from the server', async () => {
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
      return { body: log({ sets: [set] }) };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await fireEvent.press(await screen.findByRole('button', { name: 'Finish workout · 1/1' }));
    await fireEvent.press(screen.getByRole('button', { name: '8' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Good' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send and finish' }));

    expect(await screen.findByRole('header', { name: 'Workout closed' })).toBeTruthy();
    expect(screen.getByLabelText('Sets: 1')).toBeTruthy();
    expect(screen.getByLabelText('Volume, kg: 800')).toBeTruthy();
    expect(screen.getByLabelText('Minutes: 30')).toBeTruthy();
    const complete = requests.find((request) => request.method === 'POST');
    expect(complete?.path).toBe(`${LOG_PATH}/complete`);
    expect(complete?.body).toEqual({ rpe: 8, wellbeing: 'good', comment: null, completedAt: NOW.toISOString() });
    expect(complete?.idempotencyKey).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('button', { name: /Finish workout/ })).toBeNull());
  });
});
