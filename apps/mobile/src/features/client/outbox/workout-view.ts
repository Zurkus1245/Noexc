import type { SetLog, WorkoutLog } from '@noexcuse/contracts';
import { summarizeLog } from '@noexcuse/domain';
import type { OutboxEntry } from '../../../shared/offline/outbox-store';

// A set on screen: from the server ("saved"), or from the outbox ("not sent" until the server answers).
export type SetStatus = { readonly state: 'saved' } | { readonly state: 'unsent'; readonly seq: number; readonly failure: string | null };

export interface WorkoutView {
  readonly log: WorkoutLog;
  readonly setStatus: ReadonlyMap<string, SetStatus>;
  // The completion waits in the outbox: the summary is the phone's, records and the streak come with the server's answer.
  readonly completionUnsent: boolean;
  // The refusal that stopped this log; its later facts wait with it (ADR 0016 §3).
  readonly failure: string | null;
  readonly unsentCount: number;
}

// A refusal that stops the rest of the log: its start or completion, or NOT_FOUND (the link ended, or the health consent
// was withdrawn). A refused set (its number taken elsewhere, say) or deletion stops only itself.
export const stopsLog = (entry: OutboxEntry): boolean =>
  entry.failure !== null && (entry.failure === 'NOT_FOUND' || entry.operation.kind === 'start' || entry.operation.kind === 'complete');

export const slotKey = (set: Pick<SetLog, 'exerciseKey' | 'setIndex'>): string => `${set.exerciseKey}:${set.setIndex}`;

// The workout on screen is the server's log, or the one made on the phone at an unsent start, with the outbox laid over it
// (ADR 0016 §3). null: neither exists.
export function workoutView(server: WorkoutLog | undefined, entries: readonly OutboxEntry[], logId: string): WorkoutView | null {
  const own = entries.filter((entry) => entry.operation.logId === logId);
  const start = own.find((entry) => entry.operation.kind === 'start');
  const base = server ?? (start?.operation.kind === 'start' ? start.operation.local : undefined);
  if (base === undefined) return null;

  const setStatus = new Map<string, SetStatus>(base.sets.map((set) => [slotKey(set), { state: 'saved' }]));
  const sets = new Map(base.sets.map((set) => [slotKey(set), set]));
  for (const entry of own) {
    if (entry.operation.kind === 'deleteSet') {
      const { setId } = entry.operation;
      const [slot] = [...sets].find(([, set]) => set.id === setId) ?? [];
      if (slot === undefined) continue;
      if (entry.failure === null) {
        sets.delete(slot);
        setStatus.delete(slot);
      } else setStatus.set(slot, { state: 'unsent', seq: entry.seq, failure: entry.failure });
      continue;
    }
    if (entry.operation.kind !== 'set') continue;
    const { setId, body } = entry.operation;
    const slot = slotKey(body);
    // A number the server already holds under another id keeps the server's set until the refusal; the same id is a change.
    if (setStatus.get(slot)?.state === 'saved' && sets.get(slot)?.id !== setId && entry.failure === null) continue;
    sets.set(slot, { ...body, id: setId, loggedAt: body.loggedAt ?? base.startedAt });
    setStatus.set(slot, { state: 'unsent', seq: entry.seq, failure: entry.failure });
  }

  const complete = own.find((entry) => entry.operation.kind === 'complete');
  const allSets = [...sets.values()];
  const completionUnsent = complete?.operation.kind === 'complete' && base.status === 'in_progress';
  const log: WorkoutLog = completionUnsent
    ? {
        ...base,
        sets: allSets,
        status: 'completed',
        report: { rpe: complete.operation.body.rpe, wellbeing: complete.operation.body.wellbeing, comment: complete.operation.body.comment },
        completedAt: complete.operation.body.completedAt ?? null,
        summary: summarizeLog(base.workout, allSets),
      }
    : { ...base, sets: allSets };

  const failure = own.find(stopsLog)?.failure ?? null;
  return { log, setStatus, completionUnsent, failure, unsentCount: own.length };
}
