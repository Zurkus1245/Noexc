import type { StoredTokens } from './stored-tokens';

// Browser preview (ADR 0012): there is no secure store, and browser storage is not one, so tokens live in memory
// only and a page reload signs out.
let tokens: StoredTokens | null = null;

export const tokenStorage = {
  read: (): Promise<StoredTokens | null> => Promise.resolve(tokens),
  write: (value: StoredTokens): Promise<void> => {
    tokens = value;
    return Promise.resolve();
  },
  remove: (): Promise<void> => {
    tokens = null;
    return Promise.resolve();
  },
};
