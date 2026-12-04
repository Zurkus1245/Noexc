import { useQueryClient, type Query } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isStaleOutcome } from '../api/api-error';

// Reads only: while the server is silent, the queries on screen ask again at this pace. Writes are never resent here.
const RECHECK_INTERVAL_MS = 15_000;

const isStaleOnScreen = (query: Query): boolean => query.isActive() && isStaleOutcome(query.state);

// Load time of the oldest data on screen that its last refetch could not confirm; null when all is confirmed. It follows real requests, so
// it also covers a server that is down or a Wi-Fi login page, which a device network flag reports as "online".
export const useStaleData = () => {
  const queryClient = useQueryClient();
  const cache = queryClient.getQueryCache();
  const staleSince = useSyncExternalStore(
    useCallback((onChange: () => void) => cache.subscribe(onChange), [cache]),
    () =>
      cache
        .getAll()
        .filter(isStaleOnScreen)
        .reduce<number | null>((oldest, { state }) => Math.min(oldest ?? state.dataUpdatedAt, state.dataUpdatedAt), null),
  );
  const recheck = useCallback(() => void queryClient.refetchQueries({ predicate: isStaleOnScreen }), [queryClient]);

  const stale = staleSince !== null;
  useEffect(() => {
    if (!stale) return;
    const timer = setInterval(recheck, RECHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [stale, recheck]);

  return { staleSince, recheck };
};
