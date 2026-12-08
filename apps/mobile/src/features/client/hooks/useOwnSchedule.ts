import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LocalDate, ScheduleWorkoutsRequest } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import { calendarQueryKey, plansQueryKey, streakQueryKey, workoutLogQueryKey } from '../api/client-api';

// Every change of the client's own days also changes their own plan and may mend or break the streak.
const useInvalidateSchedule = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([calendarQueryKey, plansQueryKey, streakQueryKey].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
};

export const useScheduleWorkouts = () => {
  const api = useApi();
  const invalidate = useInvalidateSchedule();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (body: ScheduleWorkoutsRequest) => api.client.scheduleWorkouts(body, { idempotencyKey: key.keyFor(body) }),
    onSuccess: invalidate,
    onSettled: (_data, error) => key.settle(error),
  });
};

// Moves an own entry or a coach's one; the coach sees the new day on the next read.
export const useMoveMyEntry = () => {
  const api = useApi();
  const invalidate = useInvalidateSchedule();
  return useMutation({
    mutationFn: ({ entryId, date }: { entryId: string; date: LocalDate }) => api.client.moveEntry(entryId, { date }),
    onSuccess: invalidate,
  });
};

// A future own workout started now: it moves to today, then its log starts. One mutation, because the card that asked
// for it leaves the screen as soon as the entry has moved; a repeat after a failure is safe (same date, same log id).
export const useStartOwnEntryEarly = (entryId: string) => {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateSchedule();
  const logId = useRef(randomUUID()).current;
  return useMutation({
    mutationFn: async (today: LocalDate) => {
      await api.client.moveEntry(entryId, { date: today });
      return api.client.startWorkoutLog({ id: logId, calendarEntryId: entryId });
    },
    onSuccess: (log) => {
      queryClient.setQueryData(workoutLogQueryKey(log.id), log);
      router.push(`/workout/${log.id}`);
    },
    onSettled: invalidate,
  });
};

export const useDeleteOwnEntry = () => {
  const api = useApi();
  const invalidate = useInvalidateSchedule();
  return useMutation({ mutationFn: (entryId: string) => api.client.deleteOwnEntry(entryId), onSuccess: invalidate });
};

export const useStreak = (enabled: boolean) => {
  const api = useApi();
  return useQuery({ queryKey: streakQueryKey, queryFn: () => api.client.getStreak(), enabled });
};
