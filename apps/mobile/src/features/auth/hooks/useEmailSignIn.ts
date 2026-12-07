import type { EmailSessionRequest } from '@noexcuse/contracts';
import { useMutation } from '@tanstack/react-query';
import { useApi } from '../../../shared/api/api-context';
import { startSession } from '../../../shared/session/session-store';

export const useSendEmailCode = () => {
  const api = useApi();
  return useMutation({ mutationFn: (email: string) => api.auth.sendEmailCode({ email }) });
};

export const useOpenEmailSession = () => {
  const api = useApi();
  return useMutation({
    mutationFn: (request: EmailSessionRequest) => api.auth.openEmailSession(request),
    onSuccess: startSession,
  });
};
