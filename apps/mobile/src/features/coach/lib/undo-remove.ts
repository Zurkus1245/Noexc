import { useState } from 'react';

interface Removed<T> {
  readonly index: number;
  readonly value: T;
}

// One step of undo for a list in the plan form: the last removed item goes back to where it was. Nothing is saved until
// the coach saves the plan, so undo only restores the draft.
export function useUndoRemove<T>(values: readonly T[] | undefined, remove: (index: number) => void, insert: (index: number, value: T) => void) {
  const [removed, setRemoved] = useState<Removed<T> | null>(null);
  return {
    removedAt: removed?.index ?? null,
    remove: (index: number) => {
      const value = values?.[index];
      if (value !== undefined) setRemoved({ index, value });
      remove(index);
    },
    // A reloaded or saved plan starts without anything to undo.
    clear: () => setRemoved(null),
    undo: () => {
      if (removed === null) return;
      insert(removed.index, removed.value);
      setRemoved(null);
    },
  };
}
