import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';
import type { ConsentType } from '@noexcuse/contracts';
import {
  type AccessActor,
  type AccessScope,
  type ConsentRecord,
  type CoachClientLink,
  decideClientAccess,
  decideClientOwnWrite,
  hasValidConsent,
  isLinkOpen,
} from '@noexcuse/domain';
import { ConsentService } from '../consent/consent.service';
import { SessionService } from '../auth/session/session.service';
import { CoachingRepository, type Db } from './coaching.repository';

const NOT_FOUND_STATUS = 404;
const ACCESS_CONSENT_TYPES = ['coach_access', 'health_data'] as const satisfies readonly ConsentType[];
const OWN_WRITE_CONSENT_TYPES = ['health_data'] as const satisfies readonly ConsentType[];
const LIST_CONSENT_TYPES = ['coach_access'] as const satisfies readonly ConsentType[];

// The only path to client data: a deny is indistinguishable from a missing client (404, no existence leak).
@Injectable()
export class AccessPolicy {
  constructor(
    private readonly repo: CoachingRepository,
    private readonly consents: ConsentService,
    private readonly session: SessionService,
  ) {}

  // Writers: the open link is locked and then decided on, so a link that ends meanwhile answers 404.
  async assertClientAccessLocked(tx: Db, actor: AccessActor, clientId: string, scope: AccessScope) {
    const open = await this.repo.findOpenLink(actor.id, clientId, tx);
    if (open === null) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
    await this.repo.lockLinks(tx, [open.id]);
    return this.assertClientAccess(actor, clientId, scope, tx);
  }

  async assertClientAccess(actor: AccessActor, clientId: string, scope: AccessScope, db?: Db) {
    const [link, consents] = await Promise.all([
      this.repo.findOpenLink(actor.id, clientId, db),
      this.consents.findConsents(clientId, ACCESS_CONSENT_TYPES),
    ]);
    const decision = decideClientAccess({
      actor,
      clientId,
      link: link === null ? null : { coachId: link.coachId, clientId: link.clientId, status: link.status },
      consents,
      scope,
    });
    // An allowed actor without an open link can only be the client themself, who has no coach-side view.
    const client = link === null ? undefined : (await this.session.findPublicProfiles([clientId])).get(clientId);
    if (decision === 'deny' || link === null || client === undefined) {
      throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
    }
    return { ...link, client };
  }

  // Client writers of health data on their own link: locked like coach writers, so a link ending meanwhile answers 404.
  // reportedAt: when a fact sent late was made, for a link that has ended since.
  private async assertOwnLinkWritableLocked(tx: Db, clientId: string, linkId: string, reportedAt: Date | null): Promise<void> {
    await this.repo.lockLinks(tx, [linkId]);
    const [link, consents] = await Promise.all([
      this.repo.findLinkById(linkId, tx),
      this.consents.findConsents(clientId, OWN_WRITE_CONSENT_TYPES),
    ]);
    if (decideClientOwnWrite({ clientId, link, consents, reportedAt }) === 'deny') {
      throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
    }
  }

  // Writers of the client's own plan, calendar and logs (linkId null) lock the client id; the link path is unchanged.
  async assertOwnWritableLocked(tx: Db, clientId: string, linkId: string | null, reportedAt: Date | null = null): Promise<void> {
    if (linkId !== null) {
      await this.assertOwnLinkWritableLocked(tx, clientId, linkId, reportedAt);
      return;
    }
    await this.repo.lockLinks(tx, [clientId]);
    await this.assertOwnHealthConsent(clientId);
  }

  // Who owns a workout recorded without network: its link, or the client when that link has ended meanwhile, so that the
  // workout is kept but no coach sees it (ADR 0016 §5). Locks the owner named by the phone, as above.
  async ownerOfRecordedLocked(tx: Db, clientId: string, linkId: string | null): Promise<string | null> {
    await this.repo.lockLinks(tx, [linkId ?? clientId]);
    const link = linkId === null ? null : await this.repo.findLinkById(linkId, tx);
    if (linkId !== null && link?.clientId !== clientId) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
    await this.assertOwnHealthConsent(clientId);
    return link !== null && isLinkOpen(link.status) ? link.id : null;
  }

  // Client-owned health records (nutrition, body) need no link, only the client's own valid health_data consent.
  async assertOwnHealthConsent(clientId: string): Promise<void> {
    const consents = await this.consents.findConsents(clientId, OWN_WRITE_CONSENT_TYPES);
    if (!hasValidConsent(consents, 'health_data')) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
  }

  // Whether any coach of the client passes the health access rule right now (FR-PROG-104).
  async isHealthVisibleToAnyCoach(clientId: string): Promise<boolean> {
    const [links, consents] = await Promise.all([
      this.repo.listAllLinksOfClient(clientId),
      this.consents.findConsents(clientId, ACCESS_CONSENT_TYPES),
    ]);
    return links.some(
      (link) =>
        link.coachId !== null &&
        decideClientAccess({ actor: { id: link.coachId, role: 'coach' }, clientId, link, consents, scope: 'health' }) === 'allow',
    );
  }

  // Of the given clients, those whose health data the coach may see now (health_data valid; coach_access is the
  // caller's list filter). Training status is health data, so the coach list shows it only for these.
  async healthVisibleClients(clientIds: readonly string[]): Promise<Set<string>> {
    const consents = await this.consents.findConsentsOfUsers(clientIds, OWN_WRITE_CONSENT_TYPES);
    return new Set(clientIds.filter((id) => hasValidConsent(consents.filter((consent) => consent.userId === id), 'health_data')));
  }

  // The list-page form of the profile decision: the same rule as assertClientAccess, one consent query per page.
  async filterVisibleLinks<T extends CoachClientLink & { id: string }>(coachId: string, links: readonly T[]): Promise<T[]> {
    const clientIds = links.flatMap((link) => (link.clientId === null ? [] : [link.clientId]));
    const consents = await this.consents.findConsentsOfUsers(clientIds, LIST_CONSENT_TYPES);
    const byClient = new Map<string, ConsentRecord[]>();
    for (const consent of consents) byClient.set(consent.userId, [...(byClient.get(consent.userId) ?? []), consent]);

    return links.filter(
      (link) =>
        link.clientId !== null &&
        decideClientAccess({
          actor: { id: coachId, role: 'coach' },
          clientId: link.clientId,
          link,
          consents: byClient.get(link.clientId) ?? [],
          scope: 'profile',
        }) === 'allow',
    );
  }
}
