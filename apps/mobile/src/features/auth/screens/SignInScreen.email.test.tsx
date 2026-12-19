import * as SecureStore from 'expo-secure-store';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { problem, renderWithApi, stubFetch, type RecordedRequest, type StubResponse } from '../../../shared/test/api-harness';
import { useSession } from '../../../shared/session/session-store';
import { SignInScreen } from './SignInScreen';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-router', () => ({ Redirect: () => null }));

// The encrypted offline store is not part of sign-in; its own suite covers it.
jest.mock('../../../shared/offline/read-cache', () => ({
  eraseReadCache: jest.fn(async () => undefined),
  restoreReadCache: jest.fn(async () => undefined),
  forgetCachedReads: jest.fn(async () => undefined),
}));

const CODE_PATH = '/v1/auth/email/code';
const SESSION_PATH = '/v1/auth/email/session';
const TOKENS = { accessToken: 'access-1', refreshToken: 'refresh-1' };

const serve = (session: () => StubResponse) => (request: RecordedRequest): StubResponse =>
  request.path === CODE_PATH ? { status: 204 } : session();

const requestCode = async (email: string) => {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.press(screen.getByRole('button', { name: 'Get code' }));
  await screen.findByLabelText('Code from the email');
};

describe('SignInScreen email code', () => {
  const originalMode = process.env.EXPO_PUBLIC_AUTH_MODE;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_AUTH_MODE = 'email';
    useSession.setState({ token: null, refreshToken: null, hydration: 'ready', storedTokenNotRemoved: false });
  });

  afterEach(() => {
    if (originalMode === undefined) delete process.env.EXPO_PUBLIC_AUTH_MODE;
    else process.env.EXPO_PUBLIC_AUTH_MODE = originalMode;
  });

  it('sends a code to the address, then opens a session with it', async () => {
    const requests = stubFetch(serve(() => ({ body: TOKENS })));
    await renderWithApi(<SignInScreen />);

    await requestCode('  Anna@Example.ru ');
    expect(screen.getByText(/Code sent to anna@example.ru/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Code from the email'), '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(useSession.getState().token).toBe(TOKENS.accessToken));
    expect(requests.map(({ path, body }) => [path, body])).toEqual([
      [CODE_PATH, { email: 'anna@example.ru' }],
      [SESSION_PATH, { email: 'anna@example.ru', code: '123456' }],
    ]);
    expect(useSession.getState()).toMatchObject({ token: TOKENS.accessToken, refreshToken: TOKENS.refreshToken });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('noexcuse.refreshToken', TOKENS.refreshToken);
  });

  it('rejects a malformed address without a request', async () => {
    const requests = stubFetch(serve(() => ({ body: TOKENS })));
    await renderWithApi(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'not-an-address');
    await fireEvent.press(screen.getByRole('button', { name: 'Get code' }));

    expect(await screen.findByText('Check this field')).toBeTruthy();
    expect(requests).toHaveLength(0);
  });

  it('says so on a wrong code and keeps the user signed out; a new code clears the message', async () => {
    const requests = stubFetch(serve(() => ({ status: 422, body: problem(422, 'SIGN_IN_CODE_INVALID') })));
    await renderWithApi(<SignInScreen />);
    await requestCode('anna@example.ru');
    await fireEvent.changeText(screen.getByLabelText('Code from the email'), '000000');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    const message = 'Wrong or expired code. Request a new one.';
    expect(await screen.findByText(message)).toBeTruthy();
    expect(useSession.getState().token).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Send a new code' }));
    expect(screen.queryByText(message)).toBeNull();
    expect(requests.filter(({ path }) => path === CODE_PATH)).toHaveLength(2);
  });

  it('returns to the address step', async () => {
    stubFetch(serve(() => ({ body: TOKENS })));
    await renderWithApi(<SignInScreen />);
    await requestCode('anna@example.ru');
    await fireEvent.press(screen.getByRole('button', { name: 'Change email' }));
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('offers a retry when the email could not be sent', async () => {
    stubFetch(() => ({ status: 503, body: problem(503, 'EMAIL_NOT_SENT') }));
    await renderWithApi(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'anna@example.ru');
    await fireEvent.press(screen.getByRole('button', { name: 'Get code' }));

    expect(await screen.findByText('Could not send the email. Try again later.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByLabelText('Code from the email')).toBeNull();
  });
});
