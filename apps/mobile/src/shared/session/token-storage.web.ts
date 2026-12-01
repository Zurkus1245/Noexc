// Browser preview (ADR 0012): there is no secure store, and browser storage is not one, so the token lives in memory
// only and a page reload signs out.
let token: string | null = null;

export const tokenStorage = {
  read: (): Promise<string | null> => Promise.resolve(token),
  write: (value: string): Promise<void> => {
    token = value;
    return Promise.resolve();
  },
  remove: (): Promise<void> => {
    token = null;
    return Promise.resolve();
  },
};
