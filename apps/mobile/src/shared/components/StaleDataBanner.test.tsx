import { useQuery } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useApi } from '../api/api-context';
import { CLIENT_ID, CREATED_AT, problem, renderWithApi, signInTestSession, stubFetch } from '../test/api-harness';
import { StaleDataBanner } from './StaleDataBanner';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

const MESSAGE = /^The server is not responding\. You see the data as of \d{2}:\d{2}/;
const profile = { id: CLIENT_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: CREATED_AT };

function Name() {
  const api = useApi();
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.me.get() });
  return <Text>{me.data?.displayName ?? 'none'}</Text>;
}

const renderBanner = () =>
  renderWithApi(
    <>
      <StaleDataBanner />
      <Name />
    </>,
  );

describe('StaleDataBanner', () => {
  beforeEach(signInTestSession);

  it('appears when loaded data cannot be refreshed and leaves once a retry succeeds', async () => {
    let online = true;
    stubFetch(() => {
      if (!online) throw new TypeError('Network request failed');
      return { body: profile };
    });
    const { queryClient } = await renderBanner();
    await screen.findByText('Anna');
    expect(screen.queryByText(MESSAGE)).toBeNull();

    online = false;
    await act(() => queryClient.refetchQueries());
    expect(await screen.findByText(MESSAGE)).toBeTruthy();
    expect(screen.getByText('Anna')).toBeTruthy();

    online = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByText(MESSAGE)).toBeNull());
  });

  it('stays away when the server refuses: that is an answer, not a lost connection', async () => {
    let refused = false;
    stubFetch(() => (refused ? { status: 404, body: problem(404, 'NOT_FOUND') } : { body: profile }));
    const { queryClient } = await renderBanner();
    await screen.findByText('Anna');

    refused = true;
    await act(() => queryClient.refetchQueries());
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });
});
