import { Alert } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, CREATED_AT, USER_ID, problem, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { ClientDetailScreen } from './ClientDetailScreen';

const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ clientId: '22222222-2222-4222-8222-222222222222' }),
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

const NOT_AVAILABLE = 'This client is no longer available.';
const BACK_LABEL = 'Back';
const MANAGE_LABEL = 'Manage';
const PAUSE_LABEL = 'Pause coaching';
const RESUME_LABEL = 'Resume coaching';
const UNLINK_LABEL = 'Unlink client';
const DETAIL_PATH = `/v1/coach/clients/${CLIENT_ID}`;
const BODY_PATH = `${DETAIL_PATH}/body`;
const PAUSE_PATH = `/v1/links/${USER_ID}/pause`;
const END_PATH = `/v1/links/${USER_ID}/end`;

const detail = (status: string, trainingTime?: string) => ({
  link: { id: USER_ID, coachId: USER_ID, clientId: CLIENT_ID, status, createdAt: CREATED_AT, endedAt: null, endedBy: null },
  client: { id: CLIENT_ID, displayName: 'Anna', timezone: 'Europe/Berlin', ...(trainingTime === undefined ? {} : { trainingTime }) },
  flag: null,
});

const bodyPage = (weightKg: number | null) => ({
  items:
    weightKg === null
      ? []
      : [{ date: '2026-11-30', weightKg, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null, updatedAt: CREATED_AT }],
  nextCursor: null,
});

// Routes each request by path; the link stays `status` until an action changes it in the test.
const stubClient = ({
  status = 'active',
  weightKg = null,
  trainingTime,
  coachZone = 'Europe/Berlin',
}: { status?: string; weightKg?: number | null; trainingTime?: string; coachZone?: string } = {}) =>
  stubFetch((request) => {
    if (request.path === BODY_PATH) return { body: bodyPage(weightKg) };
    if (request.path === '/v1/me') {
      return { body: { id: USER_ID, role: 'coach', displayName: 'Coach', timezone: coachZone, createdAt: CREATED_AT } };
    }
    if (request.method === 'POST') return { body: { ...detail(status).link, status: 'paused' } };
    return { body: detail(status, trainingTime) };
  });

describe('ClientDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInTestSession();
  });

  it('shows the client loaded for the route id', async () => {
    const requests = stubClient();
    await renderWithApi(<ClientDetailScreen />);

    expect(await screen.findByText('Anna')).toBeTruthy();
    expect(requests.some((request) => request.path === DETAIL_PATH)).toBe(true);
  });

  it('shows the client training time when the API sends it', async () => {
    stubClient({ trainingTime: '17:05' });
    await renderWithApi(<ClientDetailScreen />);

    expect(await screen.findByText('Trains at 17:05')).toBeTruthy();
  });

  it('adds the coach clock when the coach lives in another zone', async () => {
    stubClient({ trainingTime: '17:05', coachZone: 'UTC' });
    await renderWithApi(<ClientDetailScreen />);

    expect(await screen.findByText('Trains at 17:05 their time · 16:05 yours')).toBeTruthy();
  });

  it('shows no training time when the API leaves it out', async () => {
    stubClient();
    await renderWithApi(<ClientDetailScreen />);

    expect(await screen.findByText('Anna')).toBeTruthy();
    expect(screen.queryByText(/Trains at/)).toBeNull();
  });

  it('shows the latest weight in the header subtitle', async () => {
    stubClient({ weightKg: 81.5 });
    await renderWithApi(<ClientDetailScreen />);

    expect(await screen.findByText('Active · 81.5 kg')).toBeTruthy();
  });

  it('shows the coach client strength, records and history, and opens a workout', async () => {
    const LOG_ID = '33333333-3333-4333-8333-333333333333';
    const point = { date: '2026-11-30', oneRepMaxKg: 116.7, weightKg: 100, reps: 5 };
    stubFetch((request) => {
      if (request.path === BODY_PATH) return { body: bodyPage(null) };
      if (request.path === `${DETAIL_PATH}/progress/strength`) return { body: { exercises: [{ name: 'Squat', points: [point], best: point }] } };
      if (request.path === `${DETAIL_PATH}/workout-logs`) {
        return { body: { items: [{ id: LOG_ID, date: '2026-11-30', title: 'Legs', sets: 5, volumeKg: 2500, rpe: 8, completedAt: CREATED_AT }] } };
      }
      if (request.path === '/v1/me') return { body: { id: USER_ID, role: 'coach', displayName: 'Coach', timezone: 'Europe/Berlin', createdAt: CREATED_AT } };
      return { body: detail('active') };
    });
    await renderWithApi(<ClientDetailScreen />);
    await fireEvent.press(await screen.findByText('Progress'));

    expect(await screen.findByText('Records')).toBeTruthy();
    expect((await screen.findAllByText('Squat')).length).toBeGreaterThan(0);
    await fireEvent.press(await screen.findByText('Legs'));
    expect(mockPush).toHaveBeenCalledWith(`/clients/${CLIENT_ID}/log/${LOG_ID}`);
  });

  it('tells the coach the client is gone on 404 and goes back', async () => {
    stubFetch(() => ({ status: 404, body: problem(404, 'NOT_FOUND') }));
    await renderWithApi(<ClientDetailScreen />);

    expect(await screen.findByText(NOT_AVAILABLE)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: BACK_LABEL }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('opens the manage sheet and pauses an active link without a confirmation', async () => {
    const requests = stubClient({ status: 'active' });
    await renderWithApi(<ClientDetailScreen />);

    fireEvent.press(await screen.findByRole('button', { name: MANAGE_LABEL }));
    fireEvent.press(await screen.findByText(PAUSE_LABEL));

    await waitFor(() => expect(requests.some((request) => request.method === 'POST' && request.path === PAUSE_PATH)).toBe(true));
  });

  it('offers resume instead of pause for a paused link', async () => {
    stubClient({ status: 'paused' });
    await renderWithApi(<ClientDetailScreen />);

    fireEvent.press(await screen.findByRole('button', { name: MANAGE_LABEL }));

    expect(await screen.findByText(RESUME_LABEL)).toBeTruthy();
    expect(screen.queryByText(PAUSE_LABEL)).toBeNull();
  });

  it('derives the target kcal from typed grams and keeps the edit on a conflict until the coach chooses', async () => {
    const target = (version: number, carbsG: number) => ({
      linkId: USER_ID,
      clientId: CLIENT_ID,
      version,
      updatedAt: CREATED_AT,
      content: { kcal: 150 * 4 + carbsG * 4 + 70 * 9, proteinG: 150, fatG: 70, carbsG, text: null },
      minKcalWarning: null,
    });
    let stored = target(1, 200);
    const requests = stubFetch((request) => {
      if (request.path === BODY_PATH) return { body: bodyPage(null) };
      if (request.method === 'PUT') {
        const { baseVersion, content } = request.body as { baseVersion: number; content: { carbsG: number } };
        if (baseVersion === 1) {
          stored = target(2, 250);
          return { status: 409, body: problem(409, 'VERSION_CONFLICT') };
        }
        stored = target(3, content.carbsG);
        return { body: stored };
      }
      if (request.path.endsWith('/nutrition')) return { body: { target: stored, days: [], entries: [] } };
      return { body: detail('active') };
    });
    await renderWithApi(<ClientDetailScreen />);
    fireEvent.press(await screen.findByText('Nutrition'));

    fireEvent.changeText(await screen.findByDisplayValue('200'), '225');
    await screen.findByDisplayValue('225');
    expect(screen.getByText(/^2.?130 kcal$/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('There is a newer version')).toBeTruthy();
    expect(screen.getByDisplayValue('225')).toBeTruthy();
    expect(screen.getByText(/C 250 g/)).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Save my version' }));

    await waitFor(() => expect(screen.queryByText('There is a newer version')).toBeNull());
    expect(screen.getByDisplayValue('225')).toBeTruthy();
    expect(requests.filter((request) => request.method === 'PUT').map((request) => (request.body as { content: { kcal: number } }).content.kcal)).toEqual([2130, 2130]);
    expect(requests.filter((request) => request.method === 'PUT').map((request) => (request.body as { baseVersion: number }).baseVersion)).toEqual([1, 2]);
  });

  it('ends the link only after the coach confirms the unlink dialog', async () => {
    const requests = stubClient({ status: 'active' });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderWithApi(<ClientDetailScreen />);

    fireEvent.press(await screen.findByRole('button', { name: MANAGE_LABEL }));
    fireEvent.press(await screen.findByText(UNLINK_LABEL));

    expect(alert).toHaveBeenCalledTimes(1);
    expect(requests.some((request) => request.path === END_PATH)).toBe(false);

    const buttons = alert.mock.calls[0]?.[2];
    buttons?.[1]?.onPress?.();

    await waitFor(() => expect(requests.some((request) => request.method === 'POST' && request.path === END_PATH)).toBe(true));
    alert.mockRestore();
  });
});
