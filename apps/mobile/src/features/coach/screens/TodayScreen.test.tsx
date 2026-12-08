import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  CLIENT_ID,
  problem,
  renderWithApi,
  signInTestSession,
  stubFetch,
} from '../../../shared/test/api-harness';
import { TodayScreen } from './TodayScreen';

const mockPush = jest.fn();

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: mockPush }),
}));

const OTHER_ID = '33333333-3333-4333-8333-333333333333';

describe('TodayScreen', () => {
  beforeEach(() => {
    signInTestSession();
    mockPush.mockClear();
  });

  it('lists who needs a reaction with the status, the action it asks for, and the way to the client', async () => {
    stubFetch((request) =>
      request.path.startsWith('/v1/coach/clients')
        ? { body: { items: [], nextCursor: null } }
        : {
            body: {
              items: [
                {
                  clientId: CLIENT_ID,
                  displayName: 'Ada',
                  clientStatus: 'missed',
                  since: '2026-11-17',
                  flag: null,
                  missedEntryId: null,
                  timezone: 'Europe/Berlin',
                },
                {
                  clientId: OTHER_ID,
                  displayName: 'Boris',
                  clientStatus: 'waiting_plan',
                  since: null,
                  flag: null,
                  missedEntryId: null,
                  timezone: 'Europe/Berlin',
                },
              ],
            },
          },
    );
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('Missed the workout of 2026-11-17')).toBeTruthy();
    expect(screen.getByText('Waiting for a plan')).toBeTruthy();
    await fireEvent.press(screen.getByText('Create plan'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/clients/[clientId]/plan',
      params: { clientId: OTHER_ID },
    });
    const [openAda] = screen.getAllByText('Open');
    if (openAda === undefined) throw new Error('Open button missing');
    await fireEvent.press(openAda);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/clients/[clientId]',
      params: { clientId: CLIENT_ID },
    });
  });

  it('opens the plan for a flagged client and clears the flag from the card', async () => {
    const requests = stubFetch((request) => {
      if (request.path.startsWith('/v1/coach/clients') && request.method === 'PUT') return { body: { flag: null } };
      if (request.path.startsWith('/v1/coach/clients')) return { body: { items: [], nextCursor: null } };
      return { body: { items: [{ clientId: CLIENT_ID, displayName: 'Ada', clientStatus: 'active', since: null, flag: 'Knee hurts', missedEntryId: null, timezone: 'Europe/Berlin' }] } };
    });
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByText('Open plan'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/clients/[clientId]/plan', params: { clientId: CLIENT_ID } });
    await fireEvent.press(screen.getByText('Clear flag'));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    expect(requests.find((request) => request.method === 'PUT')?.body).toEqual({ text: null });
  });

  it('moves a missed day of this week to the client tomorrow from the card', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-18T22:30:00.000Z'), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
    const entryId = '44444444-4444-4444-8444-444444444444';
    const requests = stubFetch((request) => {
      if (request.method === 'PATCH') return { body: {} };
      if (request.path.startsWith('/v1/coach/clients')) return { body: { items: [], nextCursor: null } };
      return {
        body: {
          items: [{ clientId: CLIENT_ID, displayName: 'Ada', clientStatus: 'missed', since: '2026-11-17', flag: null, missedEntryId: entryId, timezone: 'Asia/Novosibirsk' }],
        },
      };
    });
    await renderWithApi(<TodayScreen />);

    await fireEvent.press(await screen.findByText('Move to tomorrow'));

    await waitFor(() => expect(requests.some((request) => request.method === 'PATCH')).toBe(true));
    const patch = requests.find((request) => request.method === 'PATCH');
    // 22:30 UTC is already the 19th in Novosibirsk, so the client's tomorrow is the 20th.
    expect(patch?.path).toBe(`/v1/coach/clients/${CLIENT_ID}/calendar/${entryId}`);
    expect(patch?.body).toEqual({ date: '2026-11-20' });
    jest.useRealTimers();
  });

  it('says all is under control when the queue is empty', async () => {
    stubFetch(() => ({ body: { items: [] } }));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByText('All under control')).toBeTruthy();
  });

  it('shows the error instead of the empty state when the load fails', async () => {
    stubFetch(() => ({ status: 500, body: problem(500, 'INTERNAL') }));
    await renderWithApi(<TodayScreen />);

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByText('All under control')).toBeNull();
  });
});
