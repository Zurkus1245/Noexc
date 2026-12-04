import type { OfflineDatabase } from './schema';

// Browser preview (ADR 0012): no secure place for a key, so nothing is stored.
export const openOfflineDatabase = (): Promise<OfflineDatabase | null> => Promise.resolve(null);
export const deleteOfflineDatabase = (): Promise<void> => Promise.resolve();
