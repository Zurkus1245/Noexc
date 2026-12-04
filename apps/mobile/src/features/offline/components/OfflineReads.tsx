import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { startOfWeek, todayInTimeZone } from '@noexcuse/domain';
import { eraseReadCache, forgetOfflineReads, keepOfflineReads } from '../../../shared/offline/read-cache';
import { shiftWeek, weekEnd } from '../../../shared/week';
import { useAccountGate } from '../../account/hooks/useAccountGate';
import { calendarQueryKey, plansQueryKey } from '../../client/api/client-api';
import { useMyCalendar, useMyLinks, useMyPlans } from '../../client/hooks/useClientActions';

// Keeps a client's plan and weeks on the device while the mandatory consents hold (ADR 0016). A coach gets no copy:
// it would be other people's health data.
export function OfflineReads() {
  const queryClient = useQueryClient();
  const gate = useAccountGate();
  const timeZone = gate.status === 'ready' && gate.user.role === 'client' ? gate.user.timezone : null;
  const kept = timeZone !== null;
  // The server says the profile is gone or a mandatory consent does not hold (withdrawn on another device).
  const refused = gate.status === 'onboarding' || gate.status === 'consent';

  useEffect(() => (kept ? keepOfflineReads(queryClient) : undefined), [kept, queryClient]);
  useEffect(() => {
    // If removing fails, the next start asks the server again and lands here again.
    if (refused) void eraseReadCache().catch(() => undefined);
  }, [refused]);

  return timeZone === null ? null : <ClientReads timeZone={timeZone} />;
}

// What must be there without network even if the client has not opened its screen: the plan and the next week.
function ClientReads({ timeZone }: { readonly timeZone: string }) {
  const queryClient = useQueryClient();
  const nextWeek = shiftWeek(startOfWeek(todayInTimeZone(timeZone, new Date())), 1);
  const links = useMyLinks().data;
  useMyPlans();
  useMyCalendar({ from: nextWeek, to: weekEnd(nextWeek) });

  // A link that began or ended changes whose workouts the client has: stored weeks of the old state are dropped.
  const openLinks = links?.pages
    .flatMap((page) => page.items)
    .filter((link) => link.status !== 'ended')
    .map((link) => link.id)
    .join();
  const knownLinks = useRef(openLinks);
  useEffect(() => {
    const before = knownLinks.current;
    knownLinks.current = openLinks;
    if (before === undefined || before === openLinks) return;
    for (const queryKey of [calendarQueryKey, plansQueryKey]) {
      forgetOfflineReads(queryKey);
      void queryClient.invalidateQueries({ queryKey });
    }
  }, [openLinks, queryClient]);
  return null;
}
