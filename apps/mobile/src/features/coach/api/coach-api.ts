import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { type CoachClientsQuery, DEFAULT_PAGE_LIMIT, type LocalDate } from '@noexcuse/contracts';
import type { ApiClient } from '@noexcuse/api-client';

export const clientsQueryKey = ['coach', 'clients'] as const;

// Server-side filters of the clients list; the cache key carries them so each filter pages on its own.
export type ClientListFilter = Pick<CoachClientsQuery, 'status' | 'q'>;

export const clientsQuery = (api: ApiClient, filter: ClientListFilter = {}) =>
  infiniteQueryOptions({
    queryKey: [...clientsQueryKey, filter.status ?? 'all', filter.q ?? ''] as const,
    queryFn: ({ pageParam }) => api.coach.listClients({ ...filter, limit: DEFAULT_PAGE_LIMIT, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

export const coachClientQueryKey = (clientId: string) => ['coach', 'client', clientId] as const;

export const coachClientQuery = (api: ApiClient, clientId: string) =>
  queryOptions({
    queryKey: coachClientQueryKey(clientId),
    queryFn: () => api.coach.getClient(clientId),
  });

export const coachPlanQueryKey = (clientId: string) => ['coach', 'plan', clientId] as const;

export const coachPlanQuery = (api: ApiClient, clientId: string) =>
  queryOptions({
    queryKey: coachPlanQueryKey(clientId),
    queryFn: () => api.coach.getPlan(clientId),
  });

export const coachCalendarQueryKey = (clientId: string) => ['coach', 'calendar', clientId] as const;

export const coachCalendarQuery = (api: ApiClient, clientId: string, range: { from: LocalDate; to: LocalDate }) =>
  queryOptions({
    queryKey: [...coachCalendarQueryKey(clientId), range.from, range.to] as const,
    queryFn: () => api.coach.getCalendar(clientId, range),
  });

export const coachWorkoutLogQuery = (api: ApiClient, clientId: string, logId: string) =>
  queryOptions({
    queryKey: ['coach', 'workout-log', clientId, logId] as const,
    queryFn: () => api.coach.getWorkoutLog(clientId, logId),
  });

export const todayQueueQueryKey = ['coach', 'today'] as const;

export const todayQueueQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: todayQueueQueryKey,
    queryFn: () => api.coach.getToday(),
  });

export const coachNutritionQueryKey = (clientId: string) => ['coach', 'nutrition', clientId] as const;

export const coachNutritionQuery = (api: ApiClient, clientId: string, range: { from: LocalDate; to: LocalDate }) =>
  queryOptions({
    queryKey: [...coachNutritionQueryKey(clientId), range.from, range.to] as const,
    queryFn: () => api.coach.getNutrition(clientId, range),
  });

export const coachBodyQuery = (api: ApiClient, clientId: string) =>
  queryOptions({
    queryKey: ['coach', 'body', clientId] as const,
    queryFn: () => api.coach.listBodyEntries(clientId),
  });

// The client's completed workouts and strength from the current link (the coach sees no other history).
export const coachHistoryQuery = (api: ApiClient, clientId: string, range: { from: LocalDate; to: LocalDate }) =>
  queryOptions({
    queryKey: ['coach', 'history', clientId, range.from, range.to] as const,
    queryFn: () => api.coach.listWorkoutHistory(clientId, range),
  });

export const coachStrengthQuery = (api: ApiClient, clientId: string, range: { from: LocalDate; to: LocalDate }) =>
  queryOptions({
    queryKey: ['coach', 'strength', clientId, range.from, range.to] as const,
    queryFn: () => api.coach.getStrengthSeries(clientId, range),
  });
