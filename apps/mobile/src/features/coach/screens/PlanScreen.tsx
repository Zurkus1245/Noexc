import { useLocalSearchParams } from 'expo-router';
import { Screen, ScreenHeader } from '@noexcuse/ui';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { PlanEditor } from '../components/PlanEditor';
import { useCoachPlan } from '../hooks/useCoachPlan';

export function PlanScreen() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const plan = useCoachPlan(clientId);

  if (blockingError(plan) !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={plan.error} onRetry={() => void plan.refetch()} />
      </Screen>
    );
  }
  if (plan.data === undefined) return <LoadingView />;

  return (
    <Screen scroll>
      <ScreenHeader
        title={t('plan.title')}
        eyebrow={plan.data.version === 0 ? t('plan.new') : t('plan.version', { version: String(plan.data.version) })}
      />
      <PlanEditor clientId={clientId} plan={plan.data} onReload={() => void plan.refetch()} />
    </Screen>
  );
}
