import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { Card, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import type { ClientLinkSummary, Plan } from '@noexcuse/contracts';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { PlanCard, type LinkPlan } from '../components/PlanCard';
import { useMyLinks, useMyPlans } from '../hooks/useClientActions';

export function PlanScreen() {
  const plans = useMyPlans();
  // Links only supply coach names for the plan titles; the plan list does not wait on them.
  const links = useMyLinks();

  // The coach may change the plan while the app is in the background or on another screen, so each focus refetches it.
  useFocusEffect(
    useCallback(() => {
      void plans.refetch();
    }, [plans.refetch]),
  );

  if (plans.isPending) return <LoadingView />;

  const coachNames = coachNamesByLinkId(links.data?.pages.flatMap((page) => page.items) ?? []);
  // The coach plan only: the client's own plan (no link) is shown in Today and Program, not here.
  const items = (plans.data?.items ?? []).filter(isLinkPlan);

  return (
    <Screen>
      <ScreenHeader title={t('tabs.plan')} />
      {blockingError(plans) !== null ? <ApiErrorBanner error={plans.error} onRetry={() => void plans.refetch()} /> : null}
      <FlatList
        data={items}
        keyExtractor={(plan) => plan.linkId}
        renderItem={({ item }) => <PlanCard plan={item} coachName={coachNames.get(item.linkId)} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={plans.isRefetching} onRefresh={() => void plans.refetch()} />}
        ListEmptyComponent={
          plans.data !== undefined ? (
            <Card variant="outline">
              <Text tone="muted">{t('clientPlan.empty')}</Text>
            </Card>
          ) : undefined
        }
      />
    </Screen>
  );
}

function isLinkPlan(plan: Plan): plan is LinkPlan {
  return plan.linkId !== null;
}

function coachNamesByLinkId(links: readonly ClientLinkSummary[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const link of links) {
    if (link.coachDisplayName !== null) names.set(link.id, link.coachDisplayName);
  }
  return names;
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg, paddingBottom: spacing.xl },
});
