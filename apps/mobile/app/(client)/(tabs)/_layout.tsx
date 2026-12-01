import { Tabs } from 'expo-router';
import { t } from '../../../src/shared/i18n';
import { tabIcon, useTabBarOptions } from '../../../src/shared/theme/tab-bar';

// Five tabs as in the GymBro prototype (c-today … c-profile).
export default function ClientTabsLayout() {
  const tabBarOptions = useTabBarOptions();
  return (
    <Tabs screenOptions={tabBarOptions}>
      <Tabs.Screen name="today" options={{ title: t('tabs.today'), tabBarIcon: tabIcon('today') }} />
      <Tabs.Screen name="program" options={{ title: t('tabs.program'), tabBarIcon: tabIcon('cal') }} />
      <Tabs.Screen name="nutrition" options={{ title: t('tabs.nutrition'), tabBarIcon: tabIcon('food') }} />
      <Tabs.Screen name="progress" options={{ title: t('tabs.progress'), tabBarIcon: tabIcon('chart') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: tabIcon('user') }} />
    </Tabs>
  );
}
