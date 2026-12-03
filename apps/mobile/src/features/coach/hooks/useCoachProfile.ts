import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CoachProfile, User } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { meQueryKey } from '../../account/api/me';

// Saves the coach's specializations and experience; the cached user takes the saved profile at once.
export const useSaveCoachProfile = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profile: CoachProfile) => api.me.updateCoachProfile(profile),
    onSuccess: (saved) =>
      queryClient.setQueryData<User>(meQueryKey, (user) => (user === undefined ? user : { ...user, coachProfile: saved })),
  });
};
