import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { ApiError } from '@noexcuse/api-client';
import type { CalendarEntry } from '@noexcuse/contracts';
import { useStartWorkout } from './useWorkoutLog';

type WorkoutAction ='workout.start' | 'workout.continue' | 'workout.view';

// Start, continue or view a plan entry's workout. Shared by the Today card and the Program rows so both start the
// same log the same way. A past day is read-only, so it offers only a recorded log.
export function useWorkoutStart(entry: CalendarEntry, isToday: boolean) {
  const router = useRouter();
  const start = useStartWorkout();
  // One log id per entry: a retry after a lost answer repeats the same start instead of racing a second one.
  const logId = useRef(randomUUID()).current;
  const openLog = (id: string) => router.push(`/workout/${id}`);
  // Started on another device: the conflict names that log, so it opens instead of showing an error.
  const openStartedElsewhere = (error: unknown) => {
    const existing = error instanceof ApiError && error.code === 'WORKOUT_ALREADY_LOGGED' ? error.errors[0]?.message : undefined;
    if (existing !== undefined) openLog(existing);
  };

  const run = () =>
    entry.log === null
      ? start.mutate({ id: logId, calendarEntryId: entry.id }, { onSuccess: (log) => openLog(log.id), onError: openStartedElsewhere })
      : openLog(entry.log.id);

  return { action: workoutAction(entry, isToday), run, isPending: start.isPending, isError: start.isError, error: start.error };
}

function workoutAction(entry: CalendarEntry, isToday: boolean): WorkoutAction | null {
  if (entry.log === null) return isToday ? 'workout.start' : null;
  return isToday && entry.log.status === 'in_progress' ? 'workout.continue' : 'workout.view';
}
