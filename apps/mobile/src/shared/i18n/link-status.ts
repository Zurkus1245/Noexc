import type { ClientStatus, CoachClientSummary } from '@noexcuse/contracts';
import type { MessageKey } from './en';

type LinkStatus = CoachClientSummary['status'];

// Exhaustive over the tolerant enum, so a status added by the server renders as 'unknown' until the app is updated.
const STATUS_KEY: Record<LinkStatus, MessageKey> = {
  active: 'status.active',
  paused: 'status.paused',
  ended: 'status.ended',
  unknown: 'status.unknown',
};

export const statusLabelKey = (status: LinkStatus): MessageKey => STATUS_KEY[status];

// Route params are untyped strings; anything outside the known set is shown as unknown.
export const parseLinkStatus = (value: string | undefined): LinkStatus =>
  value !== undefined && value in STATUS_KEY ? (value as LinkStatus) : 'unknown';

// Training status of a client; null means the client withholds health data, so no status is shown.
const CLIENT_STATUS_KEY: Record<ClientStatus, MessageKey> = {
  active: 'clientStatus.active',
  missed: 'clientStatus.missed',
  waiting_plan: 'clientStatus.waiting_plan',
  paused: 'clientStatus.paused',
  unknown: 'clientStatus.unknown',
};

export const clientStatusKey = (status: ClientStatus | null): MessageKey =>
  status === null ? 'clientStatus.hidden' : CLIENT_STATUS_KEY[status];
