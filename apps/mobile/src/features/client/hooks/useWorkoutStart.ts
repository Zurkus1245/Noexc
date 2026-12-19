import { useRouter } from 'expo-router';
import type { CalendarEntry } from '@noexcuse/contracts';
import { useStartWorkout } from './useWorkoutLog';

type WorkoutAction = 'workout.start' | 'workout.continue' | 'workout.view';

// Start, continue or view a plan entry's workout. Shared by the Today card and the Program rows so both start the
// same log the same way. A past day is read-only, so it offers only a recorded log. A start is recorded on the phone and
// sent by the outbox (ADR 0016), so it works without network too.
export function useWorkoutStart(entry: CalendarEntry, isToday: boolean) {
  const router = useRouter();
  const start = useStartWorkout();
  const openLog = (id: string) => router.push(`/workout/${id}`);

  const run = () => (entry.log === null ? start.mutate(entry, { onSuccess: openLog }) : openLog(entry.log.id));

  return { action: workoutAction(entry, isToday), run, isPending: start.isPending, isError: start.isError, error: start.error };
}

function workoutAction(entry: CalendarEntry, isToday: boolean): WorkoutAction | null {
  if (entry.log === null) return isToday ? 'workout.start' : null;
  return isToday && entry.log.status === 'in_progress' ? 'workout.continue' : 'workout.view';
}
