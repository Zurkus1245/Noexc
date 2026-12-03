import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { USER_ID, problem, renderWithApi, signInTestSession, stubFetch, type RecordedRequest, type StubResponse } from '../../../shared/test/api-harness';
import { en } from '../../../shared/i18n/en';
import { ClientProfileScreen } from './ClientProfileScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: jest.fn(), push: jest.fn() }),
}));

const SWITCH_LABEL = 'Show workout streak';
const PREFERENCES_PATH = '/v1/me/preferences';

const profile = { id: USER_ID, role: 'client', displayName: 'Anna', timezone: 'Europe/Berlin', createdAt: '2026-11-02T10:00:00.000Z', showStreak: true };

const respond = (onPreferences: (request: RecordedRequest) => StubResponse) => (request: RecordedRequest): StubResponse => {
  if (request.path === PREFERENCES_PATH) return onPreferences(request);
  if (request.path === '/v1/me') return { body: profile };
  return { body: { items: [], nextCursor: null } };
};

// The switch is disabled until the profile has loaded: a press before that does nothing.
const enabledSwitch = async () => {
  await waitFor(() => expect(screen.getByRole('switch', { name: SWITCH_LABEL }).props.accessibilityState).toMatchObject({ disabled: false }));
  return screen.getByRole('switch', { name: SWITCH_LABEL });
};

describe('client profile streak switch', () => {
  beforeEach(() => signInTestSession());

  it('stores the choice on the server and shows the server value', async () => {
    const requests = stubFetch(respond(() => ({ body: { ...profile, showStreak: false } })));
    await renderWithApi(<ClientProfileScreen />);

    const toggle = await enabledSwitch();
    expect(toggle.props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(toggle);

    await waitFor(() => expect(requests.some((request) => request.path === PREFERENCES_PATH)).toBe(true));
    expect(requests.find((request) => request.path === PREFERENCES_PATH)?.body).toEqual({ showStreak: false });
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: SWITCH_LABEL }).props.accessibilityState).toMatchObject({ checked: false }),
    );
  });

  it('keeps the stored value and shows the error when the change fails', async () => {
    stubFetch(respond(() => ({ status: 500, body: problem(500, 'INTERNAL') })));
    await renderWithApi(<ClientProfileScreen />);

    await fireEvent.press(await enabledSwitch());

    expect(await screen.findByText(en['error.INTERNAL'])).toBeTruthy();
    expect(screen.getByRole('switch', { name: SWITCH_LABEL }).props.accessibilityState).toMatchObject({ checked: true, disabled: false });
  });
});
