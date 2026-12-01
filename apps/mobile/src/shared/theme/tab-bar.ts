import { createElement } from 'react';
import { Icon, borders, colors, layout, radii, tabBar, typography, type IconName } from '@noexcuse/ui';
import type { BottomTabNavigationOptions } from 'expo-router/tabs';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Floating capsule tab bar shared by the client and coach navigators. It stays in layout flow, so screens need no
// extra bottom padding; the safe-area inset becomes the gap under the capsule instead of padding inside it.
export function useTabBarOptions(): BottomTabNavigationOptions {
  const { bottom } = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  // Inset from the edges on phones; the screen's content column on wide screens.
  const barWidth = Math.min(windowWidth, layout.contentMaxWidth) - tabBar.inset * 2;
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.text,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarLabelStyle: typography.tab,
    // Label under the icon on every width, as in the prototype (the navigator puts it beside the icon on wide screens).
    tabBarLabelPosition: 'below-icon',
    tabBarStyle: {
      height: tabBar.height,
      paddingBottom: 0,
      width: barWidth,
      alignSelf: 'center',
      marginBottom: bottom + tabBar.inset,
      borderRadius: radii.full,
      overflow: 'hidden',
      borderTopWidth: borders.hairline,
      borderWidth: borders.hairline,
      borderColor: colors.divider,
      borderTopColor: colors.highlight,
      backgroundColor: colors.surface,
    },
    tabBarItemStyle: { borderRadius: radii.full },
    tabBarActiveBackgroundColor: colors.surfaceRaised,
  };
}

// The tab's icon in the navigator's tint (active / inactive), from the GymBro icon set.
export const tabIcon =
  (name: IconName): BottomTabNavigationOptions['tabBarIcon'] =>
  ({ color }) =>
    createElement(Icon, { name, color, size: tabBar.iconSize });
