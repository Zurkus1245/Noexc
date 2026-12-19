import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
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

const exerciseCard = (name: string | RegExp = /Back squat/) => screen.getByRole('button', { name });
const wheel = (label: string) => screen.getByLabelText(label);
const turn = (label: string, actionName: 'increment' | 'decrement') =>
  fireEvent(wheel(label), 'accessibilityAction', { nativeEvent: { actionName } });
// Records the exercise as the wheels show it.
const recordExercise = async () => {
  await fireEvent.press(exerciseCard());
  await fireEvent.press(screen.getByRole('button', { name: 'Save and finish' }));
};
const set = (setIndex: number, patch: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-0000000009${String(setIndex).padStart(2, '0')}`,
  exerciseKey: EXERCISE_KEY,
  setIndex,
  reps: 8,
  weightKg: 100,
  loggedAt: '2026-11-18T11:05:00.000Z',
  ...patch,
});
const twoSets = { workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise({ sets: 2 })] } };

// A server that keeps what it is sent, as the API does.
const serveLog = (patch: Record<string, unknown> = {}, sets: ReturnType<typeof set>[] = []) => {
  let kept = sets;
  return stubFetch((request) => {
    if (request.path === '/v1/me') return { body: profile };
    const id = request.path.split('/').at(-1);
    if (request.method === 'PUT') {
      const saved = savedSet(request) as ReturnType<typeof set>;
      kept = [...kept.filter((item) => item.id !== id), saved];
      return { body: saved };
    }
    if (request.method === 'DELETE') {
      kept = kept.filter((item) => item.id !== id);
      return { status: 204 };
    }
    return { body: log({ ...patch, sets: kept }) };
  });
};
const writes = (requests: readonly RecordedRequest[]) => requests.filter(({ method }) => method === 'PUT' || method === 'DELETE');

// Stands in for OutboxSender: sends whenever a fact is recorded; resend() is the timer's next pass.
let resend: () => Promise<boolean> = async () => false;
function SendNow() {
  const api = useApi();
  const queryClient = useQueryClient();
  const entries = useOutbox((state) => state.entries);
  const running = useRef<Promise<boolean> | null>(null);
  // One pass at a time, as in OutboxSender; a pass also sends what is recorded while it runs.
  resend = () => {
    running.current ??= flushOutbox(api, queryClient, CLIENT_ID).finally(() => {
      running.current = null;
    });
    return running.current;
  };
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

  it('records the whole exercise at once, with the weight turned on the wheel', async () => {
    const requests = serveLog(twoSets);
    await renderWorkout();
    expect(await screen.findByText('Leg day')).toBeTruthy();
    expect(screen.getByText('Strength · Plan version 3')).toBeTruthy();
    expect(screen.getByText('0 of 1 exercises')).toBeTruthy();
    expect(screen.getByText('2 × 5–8 · 100 kg')).toBeTruthy();

    await fireEvent.press(exerciseCard());
    await turn('kg', 'increment');
    expect(screen.getByText('2 × 8 · 102.5 kg')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save and finish' }));

    await waitFor(() => expect(writes(requests)).toHaveLength(2));
    expect(writes(requests).map(({ body }) => body)).toEqual(
      [1, 2].map((setIndex) => ({ exerciseKey: EXERCISE_KEY, setIndex, reps: 8, weightKg: 102.5, loggedAt: NOW.toISOString() })),
    );
    expect(await screen.findByLabelText('Done')).toBeTruthy();
    expect(screen.getByText('1 of 1 exercises')).toBeTruthy();
    expect(screen.getByText('Plan: 2 × 5–8 · 100 kg')).toBeTruthy();
  });

  it('follows the scroll of a wheel', async () => {
    serveLog(twoSets);
    await renderWorkout();
    await screen.findByText('Leg day');
    await fireEvent.press(exerciseCard());

    const ROW_HEIGHT = 44;
    const scrollView = wheel('reps').children[1];
    if (scrollView === undefined || typeof scrollView === 'string') throw new Error('no wheel list');
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { x: 0, y: 4.4 * ROW_HEIGHT } } });

    expect(screen.getByText('2 × 5 · 100 kg')).toBeTruthy();
  });

  it('records sets that differed, one by one', async () => {
    const requests = serveLog(twoSets);
    await renderWorkout();
    await screen.findByText('Leg day');
    await fireEvent.press(exerciseCard());

    await fireEvent.press(screen.getByRole('tab', { name: 'Set by set' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Set 2: 100×8' }));
    await turn('reps', 'decrement');
    await fireEvent.press(screen.getByRole('button', { name: 'Add a set' }));
    expect(screen.getByText('8, 7, 7 · 100 kg')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save and finish' }));

    await waitFor(() => expect(writes(requests).map(({ body }) => (body as { reps: number }).reps)).toEqual([8, 7, 7]));
  });

  it('corrects a recorded exercise: the changed set under its id, and the extra one deleted', async () => {
    const requests = serveLog(twoSets, [set(1), set(2)]);
    await renderWorkout();
    await screen.findByLabelText('Done');
    await fireEvent.press(exerciseCard());

    await turn('sets', 'decrement');
    await turn('reps', 'decrement');
    await fireEvent.press(screen.getByRole('button', { name: 'Save and finish' }));

    await waitFor(() => expect(writes(requests)).toHaveLength(2));
    expect(writes(requests).map(({ method, path }) => [method, path.split('/').at(-1)])).toEqual([
      ['PUT', set(1).id],
      ['DELETE', set(2).id],
    ]);
    expect(await screen.findByText('1 × 7 · 100 kg')).toBeTruthy();
  });

  it('takes the recording back with Undo, also on the server', async () => {
    const requests = serveLog(twoSets);
    await renderWorkout();
    await screen.findByText('Leg day');
    await recordExercise();
    await waitFor(() => expect(writes(requests)).toHaveLength(2));

    await fireEvent.press(await screen.findByRole('button', { name: /Undo/ }));

    await waitFor(() => expect(writes(requests).map(({ method }) => method)).toEqual(['PUT', 'PUT', 'DELETE', 'DELETE']));
    expect(await screen.findByText('0 of 1 exercises')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull();
  });

  it('asks before finishing with exercises left', async () => {
    const second = exercise({ key: '55555555-5555-4555-8555-555555555556', name: 'Leg press' });
    serveLog({ workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise(), second] } }, [set(1)]);
    await renderWorkout();

    await fireEvent.press(await screen.findByRole('button', { name: 'Finish workout · 1/2' }));
    expect(screen.getByText('Exercises left: 1. They will not be in the workout.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByRole('button', { name: 'Send and finish' })).toBeTruthy();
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

  it('keeps a set the server did not answer as Not sent, and resends it with the same set id', async () => {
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

    await recordExercise();
    expect(await screen.findByText('Not sent')).toBeTruthy();
    expect(screen.getByLabelText('Done')).toBeTruthy();
    await waitFor(() => expect(writes(requests)).toHaveLength(1));
    await act(() => resend());

    await waitFor(() => expect(screen.queryByText('Not sent')).toBeNull());
    expect(writes(requests)).toHaveLength(2);
    expect(writes(requests)[1]?.path).toBe(writes(requests)[0]?.path);
  });

  it('says the link is unavailable when a write answers NOT_FOUND, and deletes every set of the exercise that was not saved', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { status: 404, body: problem(404, 'NOT_FOUND') };
      return { body: log(twoSets) };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await recordExercise();

    expect(await screen.findByText('Your coach link is unavailable. The last entry was not saved; sets sent earlier are kept.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByLabelText('Done')).toBeNull());
    expect(useOutbox.getState().entries).toEqual([]);
  });

  it('labels the finish button by progress and enables it after the first exercise', async () => {
    serveLog();
    await renderWorkout();
    await screen.findByText('Leg day');
    expect(screen.getByRole('button', { name: 'Mark the first exercise' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );

    await recordExercise();

    expect(await screen.findByRole('button', { name: 'Finish workout · 1/1' })).toBeTruthy();
  });

  it('keeps the screen and the unsent set without network, and sends it once the network is back', async () => {
    let online = true;
    stubFetch((request) => {
      if (!online) throw new TypeError('Network request failed');
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { body: savedSet(request) };
      return { body: log() };
    });
    const { queryClient } = await renderWorkout();
    await screen.findByText('Leg day');

    online = false;
    await recordExercise();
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

  it('counts an unsent exercise in the progress, so the workout can be finished without network', async () => {
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.method === 'PUT') return { status: 500, body: problem(500, 'INTERNAL') };
      return { body: log() };
    });
    await renderWorkout();
    await screen.findByText('Leg day');

    await recordExercise();

    expect(await screen.findByRole('button', { name: 'Finish workout · 1/1' })).toBeTruthy();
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

    await recordExercise();

    expect(await screen.findByText('This set is already logged from another device')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('1 × 6 · 90 kg')).toBeTruthy();
  });

  it('tells the client that the coach changed the plan during the workout', async () => {
    stubFetch((request) => (request.path === '/v1/me' ? { body: profile } : { body: log({ planChangedSince: true }) }));
    await renderWorkout();
    expect(await screen.findByText('Your coach updated the plan. This workout follows version 3.')).toBeTruthy();
  });

  it('says which exercise of a finished workout was not done, instead of showing its plan as a result', async () => {
    const second = exercise({ key: '55555555-5555-4555-8555-555555555556', name: 'Leg press', sets: 3 });
    serveLog({ status: 'completed', completedAt: NOW.toISOString(), workout: { key: WORKOUT_KEY, title: 'Leg day', exercises: [exercise(), second] } }, [set(1)]);
    await renderWorkout();

    expect(await screen.findByText('Not done')).toBeTruthy();
    expect(screen.getByText('Plan: 3 × 5–8 · 100 kg')).toBeTruthy();
    expect(screen.queryByText('3 × 5–8 · 100 kg')).toBeNull();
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
