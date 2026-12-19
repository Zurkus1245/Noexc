import { act } from '@testing-library/react-native';
import { renderWithApi, stubFetch } from '../../../shared/test/api-harness';
import { useSession } from '../../../shared/session/session-store';
import { useSignOut } from './useAccountActions';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('../../../shared/offline/read-cache', () => ({
  eraseReadCache: jest.fn(async () => undefined),
  restoreReadCache: jest.fn(async () => undefined),
  forgetCachedReads: jest.fn(async () => undefined),
}));

const SIGN_OUT_PATH = '/v1/auth/session/sign-out';

let signOut: () => Promise<void>;
function CaptureSignOut() {
  const mutation = useSignOut();
  signOut = () => mutation.mutateAsync();
  return null;
}

const startWith = (refreshToken: string | null) =>
  useSession.setState({ token: 'access-1', refreshToken, hydration: 'ready', storedTokenNotRemoved: false });

describe('useSignOut', () => {
  it('revokes the refresh token on the server and forgets the tokens', async () => {
    startWith('refresh-1');
    const requests = stubFetch(() => ({ status: 204 }));
    await renderWithApi(<CaptureSignOut />);
    await act(signOut);

    expect(requests.map(({ path, body }) => [path, body])).toEqual([[SIGN_OUT_PATH, { refreshToken: 'refresh-1' }]]);
    expect(useSession.getState()).toMatchObject({ token: null, refreshToken: null });
  });

  it('signs out on the device even when the server cannot be reached', async () => {
    startWith('refresh-1');
    stubFetch(() => {
      throw new TypeError('Network request failed');
    });
    await renderWithApi(<CaptureSignOut />);
    await act(signOut);
    expect(useSession.getState().token).toBeNull();
  });

  it('makes no server call without a refresh token', async () => {
    startWith(null);
    const requests = stubFetch(() => ({ status: 204 }));
    await renderWithApi(<CaptureSignOut />);
    await act(signOut);
    expect(requests).toHaveLength(0);
    expect(useSession.getState().token).toBeNull();
  });
});
