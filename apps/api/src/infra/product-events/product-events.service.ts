import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../common/clock/clock';
import type { Prisma } from '../../generated/prisma/client';

type Db = Prisma.TransactionClient;

// Activation funnel (ADR 0010). Server-only names: clients never see them, so they are not part of the contracts.
export const PRODUCT_EVENT_TYPES = [
  'invite_created',
  'invite_redeemed',
  'first_set_logged',
  'first_workout_completed',
] as const;
export type ProductEventType = (typeof PRODUCT_EVENT_TYPES)[number];

export type ProductEventInput = { type: ProductEventType; userId: string; linkId: string | null };

// Written inside the caller's transaction, so an event exists exactly when its fact does. Ids, type and time only:
// never workout content or free text (152-FZ art. 10). A repeated per-link event is skipped by the unique index.
@Injectable()
export class ProductEvents {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async record(tx: Db, event: ProductEventInput): Promise<void> {
    await tx.productEvent.createMany({ data: [{ ...event, occurredAt: this.clock.now() }], skipDuplicates: true });
  }
}
