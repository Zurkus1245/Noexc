import type { SetLog } from '@noexcuse/contracts';
import type { Operation, OutboxEntry } from '../../../shared/offline/outbox-store';
import type { SetValues } from '../lib/set-form';

export interface ExerciseChange {
  readonly logId: string;
  readonly exerciseKey: string;
  // The sets of the exercise on screen, and what they become, in order; no values deletes the exercise's sets.
  readonly logged: readonly SetLog[];
  readonly values: readonly SetValues[];
  readonly entries: readonly OutboxEntry[];
  readonly at: string;
  readonly newId: () => string;
}

export interface ExerciseOperations {
  readonly operations: readonly Operation[];
  // Waiting writes of the same sets: the new operations take their place.
  readonly replaced: readonly number[];
}

// Only what differs is recorded (ADR 0016, amendment 2026-12-19): a changed set keeps its id, so the server replaces it.
export function exerciseOperations({ logId, exerciseKey, logged, values, entries, at, newId }: ExerciseChange): ExerciseOperations {
  const bySetIndex = new Map(logged.map((set) => [set.setIndex, set]));
  const writes = values.flatMap(({ reps, weightKg }, index): Operation[] => {
    const setIndex = index + 1;
    const current = bySetIndex.get(setIndex);
    if (current !== undefined && current.reps === reps && current.weightKg === weightKg) return [];
    return [{ kind: 'set', logId, setId: current?.id ?? newId(), body: { exerciseKey, setIndex, reps, weightKg, loggedAt: at } }];
  });
  const deletions = logged
    .filter((set) => set.setIndex > values.length)
    .map((set): Operation => ({ kind: 'deleteSet', logId, setId: set.id, deletedAt: at }));

  const operations = [...writes, ...deletions];
  const touched = new Set(operations.map((operation) => ('setId' in operation ? operation.setId : null)));
  const replaced = entries
    .filter(({ operation }) => operation.kind === 'set' && operation.logId === logId && touched.has(operation.setId))
    .map((entry) => entry.seq);
  return { operations, replaced };
}
