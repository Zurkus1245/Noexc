import {
  CompleteWorkoutLogRequestSchema,
  IsoDateTimeSchema,
  PutSetLogRequestSchema,
  StartWorkoutLogRequestSchema,
  UuidSchema,
  WorkoutLogSchema,
} from '@noexcuse/contracts';
import { z } from 'zod';
import { create } from 'zustand';
import { onOfflineErase, withDatabase } from './connection';
import type { OfflineDatabase } from './schema';

// ADR 0016 §3: a cap, so a phone that never reaches the server cannot grow without end; a full outbox refuses new facts.
export const OUTBOX_MAX_OPERATIONS = 300;

// What the phone recorded and the server has not confirmed. `start` carries the log the screen shows until the server's
// arrives; the idempotency keys are fixed at recording, so a resend after a lost answer is a repeat, not a second fact.
export const OperationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('start'),
    logId: UuidSchema,
    idempotencyKey: UuidSchema,
    body: StartWorkoutLogRequestSchema,
    local: WorkoutLogSchema,
  }),
  z.object({ kind: z.literal('set'), logId: UuidSchema, setId: UuidSchema, body: PutSetLogRequestSchema }),
  z.object({ kind: z.literal('deleteSet'), logId: UuidSchema, setId: UuidSchema, deletedAt: IsoDateTimeSchema }),
  z.object({ kind: z.literal('complete'), logId: UuidSchema, idempotencyKey: UuidSchema, body: CompleteWorkoutLogRequestSchema }),
]);
export type Operation = z.infer<typeof OperationSchema>;

export interface OutboxEntry {
  readonly seq: number;
  readonly userId: string;
  readonly operation: Operation;
  // The error code of the server's refusal: the entry, and every later one of its log, waits for the client's decision.
  readonly failure: string | null;
}

interface OutboxState {
  readonly entries: readonly OutboxEntry[];
  readonly loaded: boolean;
  // A log started here that turned out to be started on another device: the screen moves to that log.
  readonly movedLogs: Readonly<Record<string, string>>;
}

export const useOutbox = create<OutboxState>(() => ({ entries: [], loaded: false, movedLogs: {} }));

// Builds without an encrypted store (browser preview, Expo Go) keep the outbox in memory only; it then ends with the app,
// as unsent writes did before ADR 0016, and nothing is ever shown as saved before the server answers.
let memorySeq = 0;

onOfflineErase(() => useOutbox.setState({ entries: [], movedLogs: {} }));

interface Row {
  readonly seq: number;
  readonly user_id: string;
  readonly operation: string;
  readonly failure: string | null;
}

const toEntry = (row: Row): OutboxEntry | null => {
  // Written by an older app version, perhaps: an entry that no longer fits the contract cannot be sent.
  const operation = OperationSchema.safeParse(JSON.parse(row.operation)).data;
  return operation === undefined ? null : { seq: row.seq, userId: row.user_id, operation, failure: row.failure };
};

export const loadOutbox = async (): Promise<void> => {
  const rows = await withDatabase((open) => open.all<Row>('SELECT seq, user_id, operation, failure FROM outbox ORDER BY seq'));
  const entries = (rows ?? []).map(toEntry).filter((entry): entry is OutboxEntry => entry !== null);
  memorySeq = Math.max(0, ...entries.map((entry) => entry.seq));
  useOutbox.setState({ entries, loaded: true });
};

export class OutboxFullError extends Error {}
// The phone has not stored the plan or the week of this workout, so it cannot start it without the server.
export class WorkoutNotStoredError extends Error {}

// Stored before it is shown (ADR 0016 §3): the promise resolves once the fact is on the device.
export const addOperation = (userId: string, operation: Operation): Promise<void> => recordOperations(userId, [operation], []);

// Records operations that belong together and takes out the waiting ones they replace: all of it, or nothing.
export const recordOperations = async (
  userId: string,
  operations: readonly Operation[],
  replaced: readonly number[],
): Promise<void> => {
  const gone = new Set(replaced);
  const kept = useOutbox.getState().entries.filter((entry) => !gone.has(entry.seq));
  if (kept.length + operations.length > OUTBOX_MAX_OPERATIONS) throw new OutboxFullError();
  const stored = await withDatabase(async (open) => {
    const seqs: number[] = [];
    await open.exec('BEGIN');
    try {
      await deleteRows(open, replaced);
      for (const operation of operations) {
        await open.run('INSERT INTO outbox (user_id, operation) VALUES (?, ?)', userId, JSON.stringify(operation));
        const [row] = await open.all<{ seq: number }>('SELECT last_insert_rowid() AS seq');
        seqs.push(row?.seq ?? 0);
      }
      await open.exec('COMMIT');
    } catch (error) {
      await open.exec('ROLLBACK');
      throw error;
    }
    return seqs;
  });
  const added = operations.map((operation, index): OutboxEntry => {
    memorySeq = Math.max(memorySeq + 1, stored?.[index] ?? 0);
    return { seq: memorySeq, userId, operation, failure: null };
  });
  useOutbox.setState(({ entries }) => ({ entries: [...entries.filter((entry) => !gone.has(entry.seq)), ...added] }));
};

const deleteRows = async (open: OfflineDatabase, seqs: readonly number[]): Promise<void> => {
  if (seqs.length > 0) await open.run(`DELETE FROM outbox WHERE seq IN (${seqs.map(() => '?').join(',')})`, ...seqs);
};

export const removeEntries = async (seqs: readonly number[]): Promise<void> => {
  if (seqs.length === 0) return;
  const gone = new Set(seqs);
  await withDatabase((open) => deleteRows(open, seqs));
  useOutbox.setState(({ entries }) => ({ entries: entries.filter((entry) => !gone.has(entry.seq)) }));
};

export const markFailed = async (seq: number, failure: string): Promise<void> => {
  await withDatabase((open) => open.run('UPDATE outbox SET failure = ? WHERE seq = ?', failure, seq));
  useOutbox.setState(({ entries }) => ({ entries: entries.map((entry) => (entry.seq === seq ? { ...entry, failure } : entry)) }));
};

// The same workout was started on another device: the facts recorded here go into that log (ADR 0016 §5).
export const moveToLog = async (fromLogId: string, toLogId: string): Promise<void> => {
  const moved = useOutbox
    .getState()
    .entries.filter(({ operation }) => operation.logId === fromLogId && operation.kind !== 'start')
    .map((entry) => ({ ...entry, operation: { ...entry.operation, logId: toLogId } }));
  await withDatabase(async (open) => {
    for (const entry of moved) await open.run('UPDATE outbox SET operation = ? WHERE seq = ?', JSON.stringify(entry.operation), entry.seq);
  });
  const bySeq = new Map(moved.map((entry) => [entry.seq, entry]));
  useOutbox.setState(({ entries, movedLogs }) => ({
    entries: entries.map((entry) => bySeq.get(entry.seq) ?? entry),
    movedLogs: { ...movedLogs, [fromLogId]: toLogId },
  }));
};
