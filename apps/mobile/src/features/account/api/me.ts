import { queryOptions } from '@tanstack/react-query';
import type { ApiClient } from '@noexcuse/api-client';
import { UserSchema } from '@noexcuse/contracts';
import { offlineRead } from '../../../shared/offline/read-cache';

export const meQueryKey = ['me'] as const;

export const meQuery = (api: ApiClient) =>
  queryOptions({
    queryKey: meQueryKey,
    queryFn: () => api.me.get(),
    ...offlineRead(meQueryKey, UserSchema),
  });
