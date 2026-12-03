import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { LinkAction } from '@noexcuse/domain';
import { useApi } from '../../../shared/api/api-context';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import {
  type ClientListFilter,
  clientsQuery,
  clientsQueryKey,
  coachBodyQuery,
  coachClientQuery,
  coachClientQueryKey,
  todayQueueQuery,
  todayQueueQueryKey,
} from '../api/coach-api';

export const useCoachClients = (filter: ClientListFilter = {}) => {
  const api = useApi();
  return useInfiniteQuery(clientsQuery(api, filter));
};

export const useCoachClient = (clientId: string) => {
  const api = useApi();
  return useQuery(coachClientQuery(api, clientId));
};

export const useCoachBody = (clientId: string) => {
  const api = useApi();
  return useQuery(coachBodyQuery(api, clientId));
};

export const useCreateInvite = () => {
  const api = useApi();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: () => api.invites.create({ idempotencyKey: key.keyFor(null) }),
    onSettled: (_data, error) => key.settle(error),
  });
};

export const useTodayQueue = () => {
  const api = useApi();
  return useQuery(todayQueueQuery(api));
};

// Every coach view that shows a client's link state or flag: the client, the list and the Today queue.
const refreshClientViews = (queryClient: QueryClient, clientId: string) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: coachClientQueryKey(clientId) }),
    queryClient.invalidateQueries({ queryKey: clientsQueryKey }),
    queryClient.invalidateQueries({ queryKey: todayQueueQueryKey }),
  ]);

// Pause, resume or end the coach's link to a client.
export const useLinkAction = (clientId: string, linkId: string) => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (action: LinkAction) => api.links[action](linkId, { idempotencyKey: key.keyFor({ linkId, action }) }),
    onSuccess: () => refreshClientViews(queryClient, clientId),
    onSettled: (_data, error) => key.settle(error),
  });
};

// Sets the coach's flag on a client; null clears it.
export const useSetClientFlag = (clientId: string) => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string | null) => api.coach.setFlag(clientId, text),
    onSuccess: () => refreshClientViews(queryClient, clientId),
  });
};
