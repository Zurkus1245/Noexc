import { Tabs } from 'expo-router';
import { RoleGate } from '../../src/features/account/components/RoleGate';
import { t } from '../../src/shared/i18n';
import { tabIcon, useTabBarOptions } from '../../src/shared/theme/tab-bar';

// Five tabs as in the GymBro prototype; the rest are opened from them and stay out of the tab bar.
export default function ClientLayout() {
  const tabBarOptions = useTabBarOptions();
  return (
    <RoleGate role="client">
      <Tabs screenOptions={tabBarOptions}>
        <Tabs.Screen name="today" options={{ title: t('tabs.today'), tabBarIcon: tabIcon('today') }} />
        <Tabs.Screen name="program" options={{ title: t('tabs.program'), tabBarIcon: tabIcon('cal') }} />
        <Tabs.Screen name="nutrition" options={{ title: t('tabs.nutrition'), tabBarIcon: tabIcon('food') }} />
        <Tabs.Screen name="progress" options={{ title: t('tabs.progress'), tabBarIcon: tabIcon('chart') }} />
        <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: tabIcon('user') }} />
        <Tabs.Screen name="plan" options={{ href: null, title: t('tabs.plan') }} />
        <Tabs.Screen name="links" options={{ href: null, title: t('tabs.links') }} />
        <Tabs.Screen name="redeem" options={{ href: null, title: t('tabs.redeem') }} />
        <Tabs.Screen name="workout/[logId]" options={{ href: null, title: t('workout.reportTitle') }} />
        <Tabs.Screen name="food-add" options={{ href: null, title: t('food.addTitle') }} />
      </Tabs>
    </RoleGate>
  );
}
