import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { useMyLinks } from '../hooks/useClientActions';

// Shown while it is not known whether a coach leads the plan (useHasCoach is undefined): loading, or why it failed.
export function LinksPending() {
  const links = useMyLinks();
  return blockingError(links) !== null ? <ApiErrorBanner error={links.error} onRetry={() => void links.refetch()} /> : <LoadingView />;
}
