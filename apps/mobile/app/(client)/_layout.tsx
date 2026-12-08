import { Stack } from 'expo-router';
import { RoleGate } from '../../src/features/account/components/RoleGate';
import { WorkoutReminders } from '../../src/features/reminders/components/WorkoutReminders';
import { detailStackOptions } from '../../src/shared/theme/stack';

// The client's tabs sit at the bottom of a stack; screens opened from a tab (links, join, plan, workout, add food) are
// pushed over them and go back to where they were opened.
export default function ClientLayout() {
  return (
    <RoleGate role="client">
      <WorkoutReminders />
      <Stack screenOptions={detailStackOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </RoleGate>
  );
}
