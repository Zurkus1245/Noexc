import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { User } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { meQueryKey } from '../api/me';

// The server's answer replaces the cached user, so the switch shows what the server stored, never a guess.
export const useUpdatePreferences = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (showStreak: boolean) => api.me.updatePreferences({ showStreak }),
    onSuccess: (user: User) => queryClient.setQueryData(meQueryKey, user),
  });
};
