import type { LinkStatus, Role } from '@noexcuse/contracts';
import { hasValidConsent, type ConsentRecord } from './consent';
import { isLinkOpen } from './link';

export type AccessScope = 'profile' | 'health';
export type AccessDecision = 'allow' | 'deny';

export type AccessActor = { id: string; role: Role };

// A party is null only on an ended link whose user deleted their account; such a link never grants access.
export type CoachClientLink = {
  coachId: string | null;
  clientId: string | null;
  status: LinkStatus;
};

export type ClientAccessRequest = {
  actor: AccessActor;
  clientId: string;
  link: CoachClientLink | null;
  consents: readonly ConsentRecord[];
  scope: AccessScope;
};

// The link must also match clientId: a coach's link to another client must never grant access here.
export function decideClientAccess({ actor, clientId, link, consents, scope }: ClientAccessRequest): AccessDecision {
  if (actor.id === clientId) return 'allow';
  if (actor.role !== 'coach') return 'deny';
  if (link === null || link.coachId !== actor.id || link.clientId !== clientId || !isLinkOpen(link.status)) {
    return 'deny';
  }
  if (!hasValidConsent(consents, 'coach_access')) return 'deny';
  if (scope === 'health' && !hasValidConsent(consents, 'health_data')) return 'deny';
  return 'allow';
}

export type OwnWriteRequest = {
  clientId: string;
  link: (CoachClientLink & { endedAt: Date | null }) | null;
  consents: readonly ConsentRecord[];
  // When a fact sent late was made; null: it is being made now.
  reportedAt: Date | null;
};

// The client records health data on their own link only while it is open and health_data consent is valid; an ended
// link stays readable as history and takes only facts made before it ended (FR-WORK-110, ADR 0016 §5).
export function decideClientOwnWrite({ clientId, link, consents, reportedAt }: OwnWriteRequest): AccessDecision {
  if (link === null || link.clientId !== clientId) return 'deny';
  const madeBeforeEnd = reportedAt !== null && link.endedAt !== null && reportedAt <= link.endedAt;
  if (!isLinkOpen(link.status) && !madeBeforeEnd) return 'deny';
  return hasValidConsent(consents, 'health_data') ? 'allow' : 'deny';
}
