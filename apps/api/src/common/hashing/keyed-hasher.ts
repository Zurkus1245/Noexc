import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { type AppConfig, CONFIG } from '../../config/config';

// What a keyed hash is for; the purpose is part of the input, so one secret never yields the same digest for two uses.
export type HashPurpose = 'invite-code' | 'idempotency-request' | 'operator-backup-code';

// A plain SHA-256 of a short secret (a 40-bit invite code) is reversed by brute force from a leaked database in minutes.
// Keyed with a server secret that the database does not hold, the digest is useless on its own.
@Injectable()
export class KeyedHasher {
  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  hash(purpose: HashPurpose, value: string): string {
    return createHmac('sha256', this.config.dataHashSecret).update(`${purpose}\n${value}`).digest('hex');
  }
}
