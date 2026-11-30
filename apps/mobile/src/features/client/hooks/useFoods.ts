import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FOOD_LIMITS, type CreateFoodEntryRequest, type CreateUserFoodRequest } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { foodSearchQuery, foodSearchQueryKey, nutritionQueryKey } from '../api/client-api';

export const FOOD_SEARCH_DEBOUNCE_MS = 300;

// Searches once typing pauses and the query has the minimum length; previous results stay visible meanwhile.
export const useFoodSearch = (q: string) => {
  const api = useApi();
  const term = useDebouncedValue(q.trim(), FOOD_SEARCH_DEBOUNCE_MS);
  return useQuery({ ...foodSearchQuery(api, term), enabled: term.length >= FOOD_LIMITS.queryMin, placeholderData: keepPreviousData });
};

export const useAddFoodEntry = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (body: CreateFoodEntryRequest) => api.foods.createEntry(body, { idempotencyKey: key.keyFor(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionQueryKey }),
    onSettled: (_data, error) => key.settle(error),
  });
};

export const useDeleteFoodEntry = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.foods.deleteEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionQueryKey }),
  });
};

export const useCreateOwnFood = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (body: CreateUserFoodRequest) => api.foods.createOwn(body, { idempotencyKey: key.keyFor(body) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: foodSearchQueryKey }),
    onSettled: (_data, error) => key.settle(error),
  });
};
