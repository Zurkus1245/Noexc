import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BodyEntryValues, LocalDate, NutritionDayValues, NutritionTargetContent } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import {
  bodyQuery,
  bodyQueryKey,
  nutritionQuery,
  nutritionQueryKey,
  progressQuery,
  type CalendarRange,
} from '../api/client-api';

export const useMyNutrition = (range: CalendarRange) => {
  const api = useApi();
  return useQuery(nutritionQuery(api, range));
};

// PUT by date is idempotent: a retry replaces the same record, so no Idempotency-Key is needed.
export const useSaveNutritionDay = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, values }: { date: LocalDate; values: NutritionDayValues }) => api.client.putNutritionDay(date, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionQueryKey }),
  });
};

export const useDeleteNutritionDay = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (date: LocalDate) => api.client.deleteNutritionDay(date),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionQueryKey }),
  });
};

export const useBodyEntries = () => {
  const api = useApi();
  return useInfiniteQuery(bodyQuery(api));
};

export const useSaveBodyEntry = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, values }: { date: LocalDate; values: BodyEntryValues }) => api.client.putBodyEntry(date, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bodyQueryKey }),
  });
};

export const useDeleteBodyEntry = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (date: LocalDate) => api.client.deleteBodyEntry(date),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bodyQueryKey }),
  });
};

export const useProgressState = () => {
  const api = useApi();
  return useQuery(progressQuery(api));
};

// Own macros of a client without a coach; null content goes back to the automatic norm.
export const useSaveOwnTarget = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (content: NutritionTargetContent | null) => api.client.putOwnNutritionTarget({ content }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionQueryKey }),
  });
};
