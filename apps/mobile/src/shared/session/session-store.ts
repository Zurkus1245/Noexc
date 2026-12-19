import { create } from 'zustand';
import { loadOutbox } from '../offline/outbox-store';
import { eraseReadCache, forgetCachedReads, restoreReadCache } from '../offline/read-cache';
import { cancelReminders } from '../reminders/notifier';
import { queryClient } from '../query/query-client';
import type { StoredTokens } from './stored-tokens';
import { tokenStorage } from './token-storage';

export type HydrationStatus = 'loading' | 'ready' | 'failed';

interface SessionState {
  readonly token: string | null;
  readonly refreshToken: string | null;
  readonly hydration: HydrationStatus;
  // True when the stored token or the offline data could not be removed after sign-out; the sign-in screen offers a retry.
  readonly storedTokenNotRemoved: boolean;
}

// Memory copy of the stored tokens; persistence is the platform's token storage.
export const useSession = create<SessionState>(() => ({
  token: null,
  refreshToken: null,
  hydration: 'loading',
  storedTokenNotRemoved: false,
}));

// Never rejects: a failed read is the 'failed' state, which the root screen shows with a retry.
export const hydrateSession = async (): Promise<void> => {
  useSession.setState({ hydration: 'loading' });
  try {
    const tokens = await tokenStorage.read();
    // Before 'ready': the first queries take their data from the restored cache.
    if (tokens !== null) await Promise.all([restoreReadCache(), loadOutbox()]);
    useSession.setState({ token: tokens?.accessToken ?? null, refreshToken: tokens?.refreshToken ?? null, hydration: 'ready' });
  } catch {
    useSession.setState({ hydration: 'failed' });
  }
};

// Reads of an earlier session must not reach the next account. Unsent workout facts stay for their own account and are
// dropped once another account is known (ADR 0016 §6).
export const startSession = async (tokens: StoredTokens): Promise<void> => {
  await forgetCachedReads();
  await loadOutbox();
  await tokenStorage.write(tokens);
  useSession.setState({ token: tokens.accessToken, refreshToken: tokens.refreshToken });
};

// Same account, new tokens: cached data stays. Persisted before memory, so a crash in between keeps the pair that the
// server still accepts (the previous refresh token stays valid until its successor is used, ADR 0017).
export const replaceTokens = async (tokens: StoredTokens): Promise<void> => {
  await tokenStorage.write(tokens);
  useSession.setState({ token: tokens.accessToken, refreshToken: tokens.refreshToken });
};

// Removes the persisted tokens, the offline data and the scheduled reminders, each even if the other fails. A failure is kept in state (not thrown) because the session has already ended
// in memory and the screen that started the sign-out is gone by the time the delete settles.
export const clearStoredSession = async (): Promise<void> => {
  const results = await Promise.allSettled([tokenStorage.remove(), eraseReadCache(), cancelReminders()]);
  useSession.setState({ storedTokenNotRemoved: results.some(({ status }) => status === 'rejected') });
};

// Memory is cleared first so no request in flight can pick up the old token; cached server data goes too.
export const endSession = async (): Promise<void> => {
  useSession.setState({ token: null, refreshToken: null });
  queryClient.clear();
  await clearStoredSession();
};
