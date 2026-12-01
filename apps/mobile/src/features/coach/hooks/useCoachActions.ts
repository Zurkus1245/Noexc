import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LinkAction } from '@noexcuse/domain';
import { useApi } from '../../../shared/api/api-context';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import {
  clientsQuery,
  clientsQueryKey,
  coachBodyQuery,
  coachClientQuery,
  coachClientQueryKey,
  todayQueueQuery,
  todayQueueQueryKey,
} from '../api/coach-api';

export const useCoachClients = () => {
  const api = useApi();
  return useInfiniteQuery(clientsQuery(api));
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

// Pause, resume or end the coach's link to a client; each one refreshes the client, the list and the Today queue.
export const useLinkAction = (clientId: string, linkId: string) => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (action: LinkAction) => api.links[action](linkId, { idempotencyKey: key.keyFor({ linkId, action }) }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: coachClientQueryKey(clientId) }),
        queryClient.invalidateQueries({ queryKey: clientsQueryKey }),
        queryClient.invalidateQueries({ queryKey: todayQueueQueryKey }),
      ]),
    onSettled: (_data, error) => key.settle(error),
  });
};
