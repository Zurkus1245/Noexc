import type { ReactNode } from 'react';
import { Screen } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { todayInTimeZone } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { useMe } from '../hooks/useMe';

// "Today" belongs to the user's stored time zone, not the device's: screens keyed by date wait for the profile.
export function MyTodayGate({ children }: { readonly children: (today: LocalDate) => ReactNode }) {
  const me = useMe(true);
  if (blockingError(me) !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (me.data === undefined) return <LoadingView />;
  return children(todayInTimeZone(me.data.timezone, new Date()));
}
