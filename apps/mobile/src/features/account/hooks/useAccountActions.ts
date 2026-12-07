import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Share } from 'react-native';
import { useApi } from '../../../shared/api/api-context';
import { endSession, useSession } from '../../../shared/session/session-store';
import { meQueryKey } from '../api/me';

export const useUpdateName = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (displayName: string) => api.me.update({ displayName }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: meQueryKey }),
  });
};

export const useExportData = () => {
  const api = useApi();
  return useMutation({ mutationFn: () => api.me.export() });
};

export const useDeleteAccount = () => {
  const api = useApi();
  return useMutation({
    mutationFn: () => api.me.delete(),
    onSuccess: endSession,
  });
};

// The device forgets its tokens first, whatever the server answers: signing out must work offline too. The server call
// revokes the refresh token so a copy of it is useless; if it fails, the session expires there after 90 days unused.
export const useSignOut = () => {
  const api = useApi();
  return useMutation({
    mutationFn: async () => {
      const { refreshToken } = useSession.getState();
      await endSession();
      if (refreshToken !== null) await api.auth.signOut(refreshToken).catch(() => undefined);
    },
  });
};

export const useShareExport = () => useMutation({ mutationFn: (message: string) => Share.share({ message }) });
