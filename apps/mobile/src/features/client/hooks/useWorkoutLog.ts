import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompleteWorkoutLogRequest, PutSetLogRequest, WorkoutLog } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import {
  calendarQueryKey,
  streakQueryKey,
  strengthQueryKey,
  workoutHistoryQueryKey,
  workoutLogQuery,
  workoutLogQueryKey,
} from '../api/client-api';

export const useWorkoutLog = (logId: string) => {
  const api = useApi();
  return useQuery(workoutLogQuery(api, logId));
};

// The log id is generated with the intent, so a retry after a lost answer reuses it and the server replays.
export const useStartWorkout = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (body: { id: string; calendarEntryId: string }) =>
      api.client.startWorkoutLog(body, { idempotencyKey: key.keyFor(body) }),
    onSuccess: (log: WorkoutLog) => {
      queryClient.setQueryData(workoutLogQueryKey(log.id), log);
      void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
    },
    onSettled: (_data, error) => key.settle(error),
  });
};

// One mutation per set row: its state is that row's «Сохраняется / Сохранено / Не отправлено».
export const usePutSet = (logId: string) => {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ setId, body }: { setId: string; body: PutSetLogRequest }) => api.client.putSet(logId, setId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workoutLogQueryKey(logId) }),
  });
};

export const useCompleteWorkout = (logId: string) => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (report: CompleteWorkoutLogRequest) =>
      api.client.completeWorkoutLog(logId, report, { idempotencyKey: key.keyFor(report) }),
    onSuccess: (log: WorkoutLog) => {
      queryClient.setQueryData(workoutLogQueryKey(logId), log);
      void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
      // A completed workout changes the history, the strength series and the records shown on the workout screen.
      void queryClient.invalidateQueries({ queryKey: workoutHistoryQueryKey });
      void queryClient.invalidateQueries({ queryKey: strengthQueryKey });
      // The workout streak counts completed logs.
      void queryClient.invalidateQueries({ queryKey: streakQueryKey });
    },
    onSettled: (_data, error) => key.settle(error),
  });
};
