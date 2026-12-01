import { Pill } from '@noexcuse/ui';
import type { ClientStatus } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { clientStatusKey } from '../../../shared/i18n/link-status';

// Statuses that ask the coach to act are marked with the accent; the rest stay neutral.
const NEEDS_ACTION: ReadonlySet<ClientStatus> = new Set(['missed', 'waiting_plan']);

export function ClientStatusPill({ status }: { readonly status: ClientStatus | null }) {
  return <Pill label={t(clientStatusKey(status))} tone={status !== null && NEEDS_ACTION.has(status) ? 'accent' : 'default'} />;
}
