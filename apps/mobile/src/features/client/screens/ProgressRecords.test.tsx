import { fireEvent, screen } from '@testing-library/react-native';
import { CLIENT_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { ProgressScreen } from './ProgressScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: jest.fn() }),
}));

const NOW = new Date('2026-11-18T12:00:00.000Z');
const LOG_ID = '66666666-6666-4666-8666-666666666666';
const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z' };

const point = (date: string, weightKg: number, reps: number, oneRepMaxKg: number) => ({ date, oneRepMaxKg, weightKg, reps });
const squat = (points: ReturnType<typeof point>[]) => ({
  name: 'Присед',
  points,
  best: points.reduce((top, current) => (current.oneRepMaxKg > top.oneRepMaxKg ? current : top)),
});
const historyItem = { id: LOG_ID, date: '2026-11-17', title: 'Push', sets: 3, volumeKg: 1200, rpe: 7, completedAt: NOW.toISOString() };

describe('ProgressScreen records', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'setInterval', 'clearInterval'] });
    signInTestSession();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const serve = (exercises: unknown[], items: unknown[]) =>
    stubFetch((request) => {
      if (request.path === '/v1/me') return { body: profile };
      if (request.path === '/v1/client/progress/strength') return { body: { exercises } };
      if (request.path === '/v1/client/workout-logs') return { body: { items } };
      if (request.path === '/v1/client/progress') return { body: { coachSeesHealthData: false } };
      return { body: { items: [], nextCursor: null } };
    });

  it('shows the strength change, the records with their best set, and the history', async () => {
    serve(
      [squat([point('2026-11-03', 100, 5, 116.7), point('2026-11-10', 105, 5, 122.5)])],
      [historyItem],
    );
    await renderWithApi(<ProgressScreen />);

    expect(await screen.findByText('+5.8 kg')).toBeTruthy();
    expect(screen.getByText('122.5 kg')).toBeTruthy();
    expect(screen.getByText(/· 105 × 5$/)).toBeTruthy();
    expect(screen.getByText(/3 sets · RPE 7$/)).toBeTruthy();
    expect(screen.getByText('1,200 kg')).toBeTruthy();
  });

  it('opens the chart of a record outside the top exercises', async () => {
    const many = ['A', 'B', 'C', 'D'].map((name) => ({ ...squat([point('2026-11-03', 100, 5, 116.7), point('2026-11-10', 105, 5, 122.5)]), name }));
    const rare = { ...squat([point('2026-11-10', 40, 5, 46.7)]), name: 'Rare lift' };
    serve([...many, rare], []);
    await renderWithApi(<ProgressScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: /^Rare lift,/ }));
    expect(await screen.findByText('Need at least 2 workouts with this exercise')).toBeTruthy();
  });

  it('asks for a second workout before a strength change can be shown', async () => {
    serve([squat([point('2026-11-03', 100, 5, 116.7)])], []);
    await renderWithApi(<ProgressScreen />);

    expect(await screen.findByText('Need at least 2 workouts with this exercise')).toBeTruthy();
    expect(screen.getByText('Finish a workout in the app and it shows up here')).toBeTruthy();
  });

  it('shows the empty states when the client has no completed workout', async () => {
    serve([], []);
    await renderWithApi(<ProgressScreen />);

    expect(await screen.findByText('Finish a workout with sets to see your strength')).toBeTruthy();
    expect(screen.getByText('Records appear after your first finished workout')).toBeTruthy();
  });

  it('requests the last year of workouts, inclusive of today', async () => {
    const requests = serve([], []);
    await renderWithApi(<ProgressScreen />);

    await screen.findByText('Records appear after your first finished workout');
    const strength = requests.find((request) => request.path === '/v1/client/progress/strength');
    expect(strength?.query).toEqual({ from: '2025-11-18', to: '2026-11-18' });
  });
});
