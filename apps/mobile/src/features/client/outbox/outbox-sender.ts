import { ApiError, type ApiClient } from '@noexcuse/api-client';
import type { SetLog, WorkoutLog } from '@noexcuse/contracts';
import type { QueryClient } from '@tanstack/react-query';
import { isNotFoundError } from '../../../shared/api/api-error';
import { eraseOfflineData } from '../../../shared/offline/connection';
import {
  calendarQueryKey,
  streakQueryKey,
  strengthQueryKey,
  workoutHistoryQueryKey,
  workoutLogQueryKey,
} from '../api/client-api';
import { stopsLog } from './workout-view';
import { markFailed, moveToLog, removeEntries, useOutbox, type OutboxEntry } from '../../../shared/offline/outbox-store';

const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;
const UNAUTHORIZED = 401;

// What to do with an entry after the server's answer (ADR 0016 §3).
type Outcome = 'sent' | 'retry' | 'erase' | { readonly failure: string } | { readonly movedTo: string };

const outcomeOf = (entry: OutboxEntry, error: unknown): Outcome => {
  // No answer, the server's own trouble, a rate limit, an ended session: the fact waits and is sent again.
  if (!(error instanceof ApiError) || error.status === null || error.status >= SERVER_ERROR) return 'retry';
  if (error.status === TOO_MANY_REQUESTS || error.status === UNAUTHORIZED) return 'retry';
  // The account is gone: nothing recorded here may stay on the phone.
  if (error.code === 'PROFILE_REQUIRED') return 'erase';
  const startedElsewhere = entry.operation.kind === 'start' && error.code === 'WORKOUT_ALREADY_LOGGED' ? error.errors[0]?.message : undefined;
  return startedElsewhere === undefined ? { failure: error.code } : { movedTo: startedElsewhere };
};

// The answered write goes into the loaded log at once: without it the screen would show the old sets until the refetch.
const showSets = (queryClient: QueryClient, logId: string, change: (sets: readonly SetLog[]) => SetLog[]): void => {
  const queryKey = workoutLogQueryKey(logId);
  queryClient.setQueryData<WorkoutLog>(queryKey, (log) => (log === undefined ? undefined : { ...log, sets: change(log.sets) }));
  void queryClient.invalidateQueries({ queryKey });
};

const send = async (api: ApiClient, queryClient: QueryClient, { operation }: OutboxEntry): Promise<void> => {
  if (operation.kind === 'start') {
    const log = await api.client.startWorkoutLog(operation.body, { idempotencyKey: operation.idempotencyKey });
    queryClient.setQueryData(workoutLogQueryKey(log.id), log);
    void queryClient.invalidateQueries({ queryKey: calendarQueryKey });
    return;
  }
  if (operation.kind === 'set') {
    const saved = await api.client.putSet(operation.logId, operation.setId, operation.body);
    showSets(queryClient, operation.logId, (sets) => [...sets.filter((set) => set.id !== saved.id), saved]);
    return;
  }
  if (operation.kind === 'deleteSet') {
    // 404: an earlier try reached the server, or the set never did; either way it is not there (amendment 2026-12-19).
    await api.client.deleteSet(operation.logId, operation.setId, { deletedAt: operation.deletedAt }).catch((error: unknown) => {
      if (!isNotFoundError(error)) throw error;
    });
    showSets(queryClient, operation.logId, (sets) => sets.filter((set) => set.id !== operation.setId));
    return;
  }
  const log = await api.client.completeWorkoutLog(operation.logId, operation.body, { idempotencyKey: operation.idempotencyKey });
  queryClient.setQueryData(workoutLogQueryKey(log.id), log);
  // A completed workout changes the calendar, the history, the strength series, the records and the streak.
  for (const queryKey of [calendarQueryKey, workoutHistoryQueryKey, strengthQueryKey, streakQueryKey]) {
    void queryClient.invalidateQueries({ queryKey });
  }
};

// The next entry to send: the oldest of this account whose log has no refused fact before it.
const nextEntry = (entries: readonly OutboxEntry[], userId: string): OutboxEntry | undefined => {
  const stopped = new Set<string>();
  for (const entry of entries) {
    if (entry.userId !== userId) continue;
    if (stopsLog(entry)) stopped.add(entry.operation.logId);
    else if (entry.failure === null && !stopped.has(entry.operation.logId)) return entry;
  }
  return undefined;
};

// Sends one at a time, in the order recorded. Resolves true when everything sendable went, false when it has to try later.
export const flushOutbox = async (api: ApiClient, queryClient: QueryClient, userId: string): Promise<boolean> => {
  for (let entry = nextEntry(useOutbox.getState().entries, userId); entry !== undefined; entry = nextEntry(useOutbox.getState().entries, userId)) {
    const outcome = await send(api, queryClient, entry).then(
      (): Outcome => 'sent',
      (error: unknown) => outcomeOf(entry, error),
    );
    if (outcome === 'retry') return false;
    if (outcome === 'erase') {
      await eraseOfflineData();
      return true;
    }
    if (outcome === 'sent') await removeEntries([entry.seq]);
    else if ('movedTo' in outcome) {
      await moveToLog(entry.operation.logId, outcome.movedTo);
      await removeEntries([entry.seq]);
    } else {
      await markFailed(entry.seq, outcome.failure);
      // The log moved on elsewhere (another device, a closed link): show what the server has.
      void queryClient.invalidateQueries({ queryKey: workoutLogQueryKey(entry.operation.logId) });
    }
  }
  return true;
};

// Entries of another account on this phone are that person's health data: they go when someone else signs in (ADR 0016 §6).
export const dropForeignEntries = (userId: string): Promise<void> =>
  removeEntries(useOutbox.getState().entries.filter((entry) => entry.userId !== userId).map((entry) => entry.seq));
