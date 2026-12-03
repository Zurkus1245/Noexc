import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, CREATED_AT, USER_ID, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { ClientsScreen } from './ClientsScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn(), push: jest.fn() }),
}));

const LIST_PATH = '/v1/coach/clients';
const TODAY_PATH = '/v1/coach/today';
const SEARCH_LABEL = 'Search by name';

const client = {
  id: USER_ID,
  clientId: CLIENT_ID,
  displayName: 'Anna',
  status: 'active',
  clientStatus: 'active',
  flag: null,
  createdAt: CREATED_AT,
};

describe('ClientsScreen filters and search', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInTestSession();
  });

  it('lists the clients of the server and filters by status on the server', async () => {
    const requests = stubFetch((request) =>
      request.path === LIST_PATH ? { body: { items: [client], nextCursor: null } } : { body: { items: [] } },
    );
    await renderWithApi(<ClientsScreen />);

    expect(await screen.findByText('Anna')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Paused' }));

    await waitFor(() => expect(requests.some((request) => request.path === LIST_PATH && request.query.status === 'paused')).toBe(true));
  });

  it('sends the name search to the server once the input settles', async () => {
    const requests = stubFetch(() => ({ body: { items: [], nextCursor: null } }));
    await renderWithApi(<ClientsScreen />);

    await fireEvent.changeText(screen.getByLabelText(SEARCH_LABEL), '  анна ');

    await waitFor(() => expect(requests.some((request) => request.path === LIST_PATH && request.query.q === 'анна')).toBe(true));
  });

  it('shows the Today queue for the reaction chip, not the list', async () => {
    const requests = stubFetch(() => ({ body: { items: [] } }));
    await renderWithApi(<ClientsScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Need a reaction' }));

    await waitFor(() => expect(requests.some((request) => request.path === TODAY_PATH)).toBe(true));
    expect(screen.queryByLabelText(SEARCH_LABEL)).toBeNull();
  });
});
