import * as SecureStore from 'expo-secure-store';
import type { StoredTokens } from './stored-tokens';

const ACCESS_TOKEN_KEY = 'noexcuse.accessToken';
const REFRESH_TOKEN_KEY = 'noexcuse.refreshToken';

const writeOrRemove = (key: string, value: string | null): Promise<void> =>
  value === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, value);

// Native: tokens are persisted only in the OS secure store (Keychain / Keystore).
export const tokenStorage = {
  read: async (): Promise<StoredTokens | null> => {
    const [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    ]);
    return accessToken === null ? null : { accessToken, refreshToken };
  },
  write: async ({ accessToken, refreshToken }: StoredTokens): Promise<void> => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
      writeOrRemove(REFRESH_TOKEN_KEY, refreshToken),
    ]);
  },
  remove: async (): Promise<void> => {
    await Promise.all([SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY), SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY)]);
  },
};
