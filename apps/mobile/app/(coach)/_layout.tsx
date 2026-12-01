import { Stack } from 'expo-router';
import { RoleGate } from '../../src/features/account/components/RoleGate';
import { detailStackOptions } from '../../src/shared/theme/stack';

// The coach's tabs sit at the bottom of a stack; screens opened from a tab (invite) are pushed over them.
export default function CoachLayout() {
  return (
    <RoleGate role="coach">
      <Stack screenOptions={detailStackOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </RoleGate>
  );
}
