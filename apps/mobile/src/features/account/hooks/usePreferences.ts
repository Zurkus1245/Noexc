import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UpdatePreferencesRequest, User } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { meQueryKey } from '../api/me';

// The server's answer replaces the cached user, so the switch shows what the server stored, never a guess.
export const useUpdatePreferences = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (preferences: UpdatePreferencesRequest) => api.me.updatePreferences(preferences),
    onSuccess: (user: User) => queryClient.setQueryData(meQueryKey, user),
  });
};
