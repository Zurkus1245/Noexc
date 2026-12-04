import { useQueryClient, type Query } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isStaleOutcome } from '../api/api-error';

// Reads only: while the server is silent, the queries on screen ask again at this pace. Writes are never resent here.
const RECHECK_INTERVAL_MS = 15_000;

const isStaleOnScreen = (query: Query): boolean => query.isActive() && isStaleOutcome(query.state);

// True while a query on screen shows loaded data that its last refetch could not confirm. It follows real requests, so
// it also covers a server that is down or a Wi-Fi login page, which a device network flag reports as "online".
export const useStaleData = () => {
  const queryClient = useQueryClient();
  const cache = queryClient.getQueryCache();
  const stale = useSyncExternalStore(
    useCallback((onChange: () => void) => cache.subscribe(onChange), [cache]),
    () => cache.getAll().some(isStaleOnScreen),
  );
  const recheck = useCallback(() => void queryClient.refetchQueries({ predicate: isStaleOnScreen }), [queryClient]);

  useEffect(() => {
    if (!stale) return;
    const timer = setInterval(recheck, RECHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [stale, recheck]);

  return { stale, recheck };
};
