import { Tabs } from 'expo-router';
import { RoleGate } from '../../src/features/account/components/RoleGate';
import { useTodayQueue } from '../../src/features/coach/hooks/useCoachActions';
import { t } from '../../src/shared/i18n';
import { tabIcon, useTabBarOptions } from '../../src/shared/theme/tab-bar';

export default function CoachLayout() {
  return (
    <RoleGate role="coach">
      <CoachTabs />
    </RoleGate>
  );
}

// Inside the role gate, so the queue is only requested for a coach. The badge shows the last successful count and
// disappears while the queue fails to load: a stale number is never shown as current.
function CoachTabs() {
  const tabBarOptions = useTabBarOptions();
  const queue = useTodayQueue();
  const count = queue.isError ? 0 : (queue.data?.items.length ?? 0);
  return (
    <Tabs screenOptions={tabBarOptions}>
      <Tabs.Screen name="today" options={{ title: t('tabs.today'), tabBarIcon: tabIcon('bell'), tabBarBadge: count > 0 ? count : undefined }} />
      <Tabs.Screen name="clients" options={{ title: t('tabs.clients'), tabBarIcon: tabIcon('users') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: tabIcon('user') }} />
      {/* Opened from Clients and Profile. */}
      <Tabs.Screen name="invite" options={{ href: null, title: t('tabs.invite') }} />
    </Tabs>
  );
}
