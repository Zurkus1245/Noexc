import { colors } from '@noexcuse/ui';
import type { NativeStackNavigationOptions } from 'expo-router';

// Screens opened over the tabs (links, plan, workout, add food, invite): a bare back control on the app background.
// Each screen renders its own title, so the header carries none.
export const detailStackOptions: NativeStackNavigationOptions = {
  headerShown: true,
  headerTitle: '',
  headerShadowVisible: false,
  headerTintColor: colors.text,
  headerStyle: { backgroundColor: colors.background },
  headerBackButtonDisplayMode: 'minimal',
};
