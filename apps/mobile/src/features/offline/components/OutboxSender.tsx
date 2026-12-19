import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useApi } from '../../../shared/api/api-context';
import { useAccountGate } from '../../account/hooks/useAccountGate';
import { dropForeignEntries, flushOutbox } from '../../client/outbox/outbox-sender';
import { useOutbox } from '../../../shared/offline/outbox-store';

// ADR 0016 §3: every 15 s while something waits; after no answer the pause doubles, up to five minutes.
const RETRY_MS = 15_000;
const MAX_RETRY_MS = 5 * 60_000;

// Sends the client's recorded workout facts: at start, when the app returns to the front, after each new fact, and
// on a timer while anything waits. Sending happens only in the foreground (no background sending in the first version).
export function OutboxSender() {
  const gate = useAccountGate();
  const userId = gate.status === 'ready' && gate.user.role === 'client' ? gate.user.id : null;
  return userId === null ? null : <Sender userId={userId} />;
}

function Sender({ userId }: { readonly userId: string }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const loaded = useOutbox((state) => state.loaded);
  const waiting = useOutbox((state) => state.entries.some((entry) => entry.userId === userId && entry.failure === null));
  const added = useOutbox((state) => state.entries.length);
  const running = useRef(false);
  const delay = useRef(RETRY_MS);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (loaded) void dropForeignEntries(userId);
  }, [loaded, userId]);

  useEffect(() => {
    if (!loaded) return undefined;
    let stopped = false;
    const run = async () => {
      if (running.current || stopped) return;
      running.current = true;
      if (timer.current !== null) clearTimeout(timer.current);
      const done = await flushOutbox(api, queryClient, userId).catch(() => false);
      running.current = false;
      delay.current = done ? RETRY_MS : Math.min(delay.current * 2, MAX_RETRY_MS);
      if (!stopped && !done) timer.current = setTimeout(() => void run(), delay.current);
    };
    void run();
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        delay.current = RETRY_MS;
        void run();
      }
    });
    return () => {
      stopped = true;
      foreground.remove();
      if (timer.current !== null) clearTimeout(timer.current);
    };
    // A new fact (added) or a newly waiting one starts a pass at once.
  }, [api, queryClient, userId, loaded, waiting, added]);

  return null;
}
