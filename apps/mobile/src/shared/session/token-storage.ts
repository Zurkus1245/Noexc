import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'noexcuse.accessToken';

// Native: the token is persisted only in the OS secure store (Keychain / Keystore).
export const tokenStorage = {
  read: (): Promise<string | null> => SecureStore.getItemAsync(TOKEN_KEY),
  write: (token: string): Promise<void> => SecureStore.setItemAsync(TOKEN_KEY, token),
  remove: (): Promise<void> => SecureStore.deleteItemAsync(TOKEN_KEY),
};
