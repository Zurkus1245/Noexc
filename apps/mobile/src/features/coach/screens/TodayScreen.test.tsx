import { fireEvent, screen } from '@testing-library/react-native';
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
                },
                {
                  clientId: OTHER_ID,
                  displayName: 'Boris',
                  clientStatus: 'waiting_plan',
                  since: null,
                  flag: null,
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
