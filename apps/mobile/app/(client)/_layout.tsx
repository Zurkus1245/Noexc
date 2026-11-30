import { Tabs } from 'expo-router';
import { RoleGate } from '../../src/features/account/components/RoleGate';
import { t } from '../../src/shared/i18n';
import { useTabBarOptions } from '../../src/shared/theme/tab-bar';

export default function ClientLayout() {
  const tabBarOptions = useTabBarOptions();
  return (
    <RoleGate role="client">
      <Tabs screenOptions={tabBarOptions}>
        <Tabs.Screen name="links" options={{ title: t('tabs.links') }} />
        <Tabs.Screen name="plan" options={{ title: t('tabs.plan') }} />
        <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar') }} />
        <Tabs.Screen name="nutrition" options={{ title: t('tabs.nutrition') }} />
        <Tabs.Screen name="progress" options={{ title: t('tabs.progress') }} />
        <Tabs.Screen name="redeem" options={{ title: t('tabs.redeem') }} />
        <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
        {/* Opened from the calendar, not a tab of its own. */}
        <Tabs.Screen name="workout/[logId]" options={{ href: null, title: t('workout.reportTitle') }} />
        {/* Opened from Nutrition. */}
        <Tabs.Screen name="food-add" options={{ href: null, title: t('food.addTitle') }} />
      </Tabs>
    </RoleGate>
  );
}
