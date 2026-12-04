import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { ApiClient } from '@noexcuse/api-client';
import {
  CalendarEntriesResponseSchema,
  ClientLinksPageSchema,
  ClientPlansResponseSchema,
  WorkoutLogSchema,
  type LocalDate,
} from '@noexcuse/contracts';
import { z } from 'zod';
import { offlineRead } from '../../../shared/offline/read-cache';

export const linksQueryKey = ['client', 'links'] as const;
export const calendarQueryKey = ['client', 'calendar'] as const;
export const plansQueryKey = ['client', 'plans'] as const;

export interface CalendarRange {
  readonly from: LocalDate;
  readonly to: LocalDate;
}

export const calendarQuery = (api: ApiClient, range: CalendarRange) =>
  queryOptions({
    queryKey: [...calendarQueryKey, range.from, range.to],
    queryFn: () => api.client.getCalendar(range),
    ...offlineRead([...calendarQueryKey, range.from, range.to], CalendarEntriesResponseSchema),
  });

export const plansQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: plansQueryKey,
    queryFn: () => api.client.listPlans(),
    ...offlineRead(plansQueryKey, ClientPlansResponseSchema),
  });

const StoredLinksSchema = z.object({
  pages: z.array(ClientLinksPageSchema),
  // The first page has no cursor; JSON turns that undefined into null.
  pageParams: z.array(z.string().nullable().transform((cursor) => cursor ?? undefined)),
});

export const linksQuery = (api: ApiClient) =>
  infiniteQueryOptions({
    queryKey: linksQueryKey,
    queryFn: ({ pageParam }) => api.links.listOwn({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    ...offlineRead(linksQueryKey, StoredLinksSchema),
  });

export const workoutLogQueryKey = (logId: string) => ['client', 'workout-log', logId] as const;

export const workoutLogQuery = (api: ApiClient, logId: string) =>
  queryOptions({
    queryKey: workoutLogQueryKey(logId),
    queryFn: () => api.client.getWorkoutLog(logId),
    // Only the workout being done: finished ones are history, which needs network.
    ...offlineRead(workoutLogQueryKey(logId), WorkoutLogSchema, (log) => log.status === 'in_progress'),
  });

export const workoutHistoryQueryKey = ['client', 'workout-history'] as const;
export const strengthQueryKey = ['client', 'strength'] as const;
export const streakQueryKey = ['client', 'streak'] as const;

export const workoutHistoryQuery = (api: ApiClient, range: CalendarRange) =>
  queryOptions({
    queryKey: [...workoutHistoryQueryKey, range.from, range.to],
    queryFn: () => api.client.listWorkoutHistory(range),
  });

export const streakQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: streakQueryKey,
    queryFn: () => api.client.getStreak(),
  });

export const strengthQuery = (api: ApiClient, range: CalendarRange) =>
  queryOptions({
    queryKey: [...strengthQueryKey, range.from, range.to],
    queryFn: () => api.client.getStrengthSeries(range),
  });

export const nutritionQueryKey = ['client', 'nutrition'] as const;
export const bodyQueryKey = ['client', 'body'] as const;
export const progressQueryKey = ['client', 'progress'] as const;

export const nutritionQuery = (api: ApiClient, range: CalendarRange) =>
  queryOptions({
    queryKey: [...nutritionQueryKey, range.from, range.to],
    queryFn: () => api.client.getNutrition(range),
  });

export const bodyQuery = (api: ApiClient) =>
  infiniteQueryOptions({
    queryKey: bodyQueryKey,
    queryFn: ({ pageParam }) => api.client.listBodyEntries({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

export const progressQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: progressQueryKey,
    queryFn: () => api.client.getProgress(),
  });

export const foodSearchQueryKey = ['client', 'food-search'] as const;

export const foodSearchQuery = (api: ApiClient, q: string) =>
  queryOptions({
    queryKey: [...foodSearchQueryKey, q] as const,
    queryFn: () => api.foods.search({ q }),
  });
