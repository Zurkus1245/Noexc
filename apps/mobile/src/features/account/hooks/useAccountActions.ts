import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Share } from 'react-native';
import { useApi } from '../../../shared/api/api-context';
import { endSession } from '../../../shared/session/session-store';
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

export const useSignOut = () => useMutation({ mutationFn: endSession });

export const useShareExport = () => useMutation({ mutationFn: (message: string) => Share.share({ message }) });
