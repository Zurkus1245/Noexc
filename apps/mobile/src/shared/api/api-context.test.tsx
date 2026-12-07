import type { ApiClient } from '@noexcuse/api-client';
import * as SecureStore from 'expo-secure-store';
import { problem, renderWithApi, stubFetch, type RecordedRequest, type StubResponse } from '../test/api-harness';
import { useSession } from '../session/session-store';
import { useApi } from './api-context';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const REFRESH_PATH = '/v1/auth/session/refresh';
const OLD = { accessToken: 'access-1', refreshToken: 'refresh-1' };
const NEW = { accessToken: 'access-2', refreshToken: 'refresh-2' };

let api: ApiClient;
function CaptureApi() {
  api = useApi();
  return null;
}

// The client takes global fetch when created, so each test stubs it before rendering.
// DELETE /v1/me answers 204 for the new access token only; the refresh endpoint answers with `refresh`.
const serve = (refresh: () => StubResponse) => (request: RecordedRequest): StubResponse => {
  if (request.path === REFRESH_PATH) return refresh();
  return request.authorization === `Bearer ${NEW.accessToken}` ? { status: 204 } : { status: 401, body: problem(401, 'UNAUTHENTICATED') };
};

describe('ApiProvider session refresh', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSession.setState({ token: OLD.accessToken, refreshToken: OLD.refreshToken, hydration: 'ready', storedTokenNotRemoved: false });
  });

  it('refreshes once on a 401, stores the new pair and retries with it', async () => {
    const requests = stubFetch(serve(() => ({ body: NEW })));
    await renderWithApi(<CaptureApi />);
    await api.me.delete();

    expect(requests.map(({ path }) => path)).toEqual(['/v1/me', REFRESH_PATH, '/v1/me']);
    expect(requests[1]?.body).toEqual({ refreshToken: OLD.refreshToken });
    expect(useSession.getState()).toMatchObject({ token: NEW.accessToken, refreshToken: NEW.refreshToken });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('noexcuse.refreshToken', NEW.refreshToken);
  });

  it('spends the refresh token once for parallel 401s', async () => {
    const requests = stubFetch(serve(() => ({ body: NEW })));
    await renderWithApi(<CaptureApi />);
    await Promise.all([api.me.delete(), api.me.delete()]);
    expect(requests.filter(({ path }) => path === REFRESH_PATH)).toHaveLength(1);
  });

  it('ends the session when the server refuses the refresh token', async () => {
    stubFetch(serve(() => ({ status: 401, body: problem(401, 'UNAUTHENTICATED') })));
    await renderWithApi(<CaptureApi />);
    await expect(api.me.delete()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(useSession.getState()).toMatchObject({ token: null, refreshToken: null });
  });

  it('keeps the session when the refresh gets no answer', async () => {
    stubFetch(serve(() => ({ status: 500, body: problem(500, 'INTERNAL') })));
    await renderWithApi(<CaptureApi />);
    await expect(api.me.delete()).rejects.toMatchObject({ code: 'INTERNAL' });
    expect(useSession.getState()).toMatchObject({ token: OLD.accessToken, refreshToken: OLD.refreshToken });
  });

  it('ends a session without a refresh token on the first 401', async () => {
    useSession.setState({ refreshToken: null });
    const requests = stubFetch(serve(() => ({ body: NEW })));
    await renderWithApi(<CaptureApi />);
    await expect(api.me.delete()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(requests.map(({ path }) => path)).toEqual(['/v1/me']);
    expect(useSession.getState().token).toBeNull();
  });
});
