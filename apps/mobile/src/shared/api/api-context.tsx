import { ApiError, createApiClient, type ApiClient } from '@noexcuse/api-client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { getApiBaseUrl } from '../../config/env';
import { endSession, replaceTokens, useSession } from '../session/session-store';

const HTTP_UNAUTHORIZED = 401;

const ApiContext = createContext<ApiClient | null>(null);

const sessionExpired = (): ApiError =>
  new ApiError({ code: 'UNAUTHENTICATED', status: HTTP_UNAUTHORIZED, requestId: null, detail: 'Session expired' });

export function ApiProvider({ children }: { readonly children: ReactNode }) {
  const client = useMemo(() => {
    // One refresh at a time: parallel 401s for the same token wait for it instead of spending the refresh token twice.
    let renewal: Promise<void> | null = null;

    // The server refused the refresh token (reused, idle, revoked) or there is none (local issuer): the session ends.
    // Any other failure (no network, server error) keeps the session; the caller sees that error.
    const renew = async (refreshToken: string | null): Promise<void> => {
      if (refreshToken === null) {
        await endSession();
        throw sessionExpired();
      }
      try {
        await replaceTokens(await api.auth.refresh(refreshToken));
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== HTTP_UNAUTHORIZED) throw error;
        await endSession();
        throw sessionExpired();
      }
    };

    // A 401 for a token that has since been replaced belongs to a past session or an earlier refresh and must not
    // refresh again; the single retry then runs with the current token.
    const onRefresh = async (rejectedToken: string | null): Promise<void> => {
      const { token, refreshToken } = useSession.getState();
      if (token !== rejectedToken) return;
      renewal ??= renew(refreshToken).finally(() => {
        renewal = null;
      });
      return renewal;
    };

    const api = createApiClient({
      baseUrl: getApiBaseUrl(),
      getAccessToken: async () => useSession.getState().token,
      onRefresh,
      fetch,
    });
    return api;
  }, []);
  return <ApiContext.Provider value={client}>{children}</ApiContext.Provider>;
}

export const useApi = (): ApiClient => {
  const client = useContext(ApiContext);
  if (client === null) throw new Error('useApi must be used inside ApiProvider');
  return client;
};
