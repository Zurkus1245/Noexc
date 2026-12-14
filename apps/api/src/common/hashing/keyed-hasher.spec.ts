import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../../config/config';
import { KeyedHasher } from './keyed-hasher';

const hasherWith = (dataHashSecret: string) => new KeyedHasher({ dataHashSecret } as AppConfig);

describe('KeyedHasher', () => {
  const hasher = hasherWith('s'.repeat(32));

  it('is stable for one secret and value', () => {
    expect(hasher.hash('invite-code', '7K2QM9XA')).toBe(hasher.hash('invite-code', '7K2QM9XA'));
    expect(hasher.hash('invite-code', '7K2QM9XA')).toHaveLength(64);
  });

  it('depends on the secret, so a leaked digest cannot be brute-forced without it', () => {
    expect(hasherWith('t'.repeat(32)).hash('invite-code', '7K2QM9XA')).not.toBe(hasher.hash('invite-code', '7K2QM9XA'));
  });

  it('separates purposes', () => {
    expect(hasher.hash('idempotency-request', '7K2QM9XA')).not.toBe(hasher.hash('invite-code', '7K2QM9XA'));
  });
});
