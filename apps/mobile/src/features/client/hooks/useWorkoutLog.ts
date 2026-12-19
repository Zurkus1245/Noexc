import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { ApiClient } from '@noexcuse/api-client';
import { randomUUID } from 'expo-crypto';
import type { CalendarEntry, CompleteWorkoutLogRequest, Plan, WorkoutLog } from '@noexcuse/contracts';
import { summarizeLog } from '@noexcuse/domain';
import { useApi } from '../../../shared/api/api-context';
import { addOperation, recordOperations, removeEntries, useOutbox, WorkoutNotStoredError } from '../../../shared/offline/outbox-store';
import { meQuery } from '../../account/api/me';
import { plansQuery, workoutLogQuery } from '../api/client-api';
import { exerciseOperations, type ExerciseChange } from '../outbox/exercise-operations';
import { workoutView } from '../outbox/workout-view';

// The workout on screen: the server's log with the facts of the outbox laid over it (ADR 0016 §3). While only the
// phone knows of the log (its start not sent yet), the server is not asked for it.
export const useWorkoutLog = (logId: string) => {
  const api = useApi();
  const entries = useOutbox((state) => state.entries);
  const startUnsent = entries.some(({ operation }) => operation.logId === logId && operation.kind === 'start');
  const query = useQuery({ ...workoutLogQuery(api, logId), enabled: !startUnsent });
  return { query, view: workoutView(query.data, entries, logId) };
};

// Facts are recorded for the signed-in client; the outbox keeps whose they are. Read when a fact is recorded, from the
// stored copy first, so recording needs no network.
const clientId = async (api: ApiClient, queryClient: QueryClient): Promise<string> => (await queryClient.ensureQueryData(meQuery(api))).id;

const useRecorder = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  return { api, queryClient, userId: () => clientId(api, queryClient) };
};

// The log made on the phone from the stored week and plan: the screen shows it until the server's answer replaces it.
const localLog = (entry: CalendarEntry, plan: Plan, logId: string, startedAt: string): WorkoutLog | null =>
  entry.workout === null
    ? null
    : {
        id: logId,
        linkId: entry.linkId,
        clientId: entry.clientId,
        calendarEntryId: entry.id,
        date: entry.date,
        workoutKey: entry.workoutKey,
        planVersion: plan.version,
        blockTitle: entry.blockTitle,
        workout: entry.workout,
        status: 'in_progress',
        sets: [],
        report: null,
        summary: summarizeLog(entry.workout, []),
        startedAt,
        completedAt: null,
        planChangedSince: false,
        records: [],
        previous: [],
      };

// Starts the workout on the phone: the start goes into the outbox with what the phone knew (ADR 0016 §4), so it is the
// same with or without network.
export const useStartWorkout = () => {
  const recorder = useRecorder();
  return useMutation({
    mutationFn: async (entry: CalendarEntry): Promise<string> => {
      const plans = await recorder.queryClient.ensureQueryData(plansQuery(recorder.api)).catch(() => undefined);
      const plan = plans?.items.find((item) => item.linkId === entry.linkId);
      const logId = randomUUID();
      const startedAt = new Date().toISOString();
      const local = plan === undefined ? null : localLog(entry, plan, logId, startedAt);
      if (plan === undefined || plan.version < 1 || local === null) throw new WorkoutNotStoredError();
      await addOperation(await recorder.userId(), {
        kind: 'start',
        logId,
        idempotencyKey: randomUUID(),
        body: {
          id: logId,
          calendarEntryId: entry.id,
          recorded: { startedAt, linkId: entry.linkId, planVersion: plan.version, workoutKey: entry.workoutKey },
        },
        local,
      });
      return logId;
    },
  });
};

// Records a whole exercise: the first time, a correction, or the undo of either (values back to what was there before).
export const useRecordExercise = (logId: string) => {
  const recorder = useRecorder();
  return useMutation({
    mutationFn: async (change: Pick<ExerciseChange, 'exerciseKey' | 'logged' | 'values'>) => {
      const userId = await recorder.userId();
      const { entries } = useOutbox.getState();
      const { operations, replaced } = exerciseOperations({ ...change, logId, entries, at: new Date().toISOString(), newId: randomUUID });
      if (operations.length > 0) await recordOperations(userId, operations, replaced);
    },
  });
};

export const useCompleteWorkout = (logId: string) => {
  const recorder = useRecorder();
  return useMutation({
    mutationFn: async (report: CompleteWorkoutLogRequest) =>
      addOperation(await recorder.userId(), {
        kind: 'complete',
        logId,
        idempotencyKey: randomUUID(),
        body: { ...report, completedAt: new Date().toISOString() },
      }),
  });
};

// The client's answer to a refusal: the fact the server did not take leaves the outbox (ADR 0016 §3).
export const useDiscardUnsent = () => useMutation({ mutationFn: (seqs: readonly number[]) => removeEntries(seqs) });
