import { Stack } from 'expo-router';
import { detailStackOptions } from '../../../../src/shared/theme/stack';

// The Clients tab owns a stack: list → client → plan / calendar / workout, so back returns within the tab.
export default function ClientsStackLayout() {
  return (
    <Stack screenOptions={detailStackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
