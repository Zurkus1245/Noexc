import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { open, seal } from './secret-box';
import { matchStep, stepAt, toBase32, totpCode } from './totp';

// RFC 6238 appendix B, SHA-1 secret; the 8-digit reference values end in these 6 digits.
const RFC_SECRET = Buffer.from('12345678901234567890', 'ascii');
const RFC_VECTORS: [number, string][] = [
  [59, '287082'],
  [1111111109, '081804'],
  [1234567890, '005924'],
  [2000000000, '279037'],
];

const at = (seconds: number): Date => new Date(seconds * 1000);

describe('totp', () => {
  it.each(RFC_VECTORS)('matches RFC 6238 at %i s', (seconds, code) => {
    expect(totpCode(RFC_SECRET, stepAt(at(seconds)))).toBe(code);
  });

  it('encodes base32 as RFC 4648', () => {
    expect(toBase32(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
  });

  it('accepts one step of drift and refuses older ones', () => {
    const now = at(1234567890);
    const step = stepAt(now);
    expect(matchStep(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now, null)).toBe(step - 1);
    expect(matchStep(RFC_SECRET, totpCode(RFC_SECRET, step - 2), now, null)).toBeNull();
  });

  it('never accepts a used step again', () => {
    const now = at(1234567890);
    const step = stepAt(now);
    expect(matchStep(RFC_SECRET, totpCode(RFC_SECRET, step), now, step)).toBeNull();
  });
});

describe('secret box', () => {
  it('round-trips and refuses another key', () => {
    const key = randomBytes(32);
    const sealed = seal(key, RFC_SECRET);
    expect(open(key, sealed).equals(RFC_SECRET)).toBe(true);
    expect(() => open(randomBytes(32), sealed)).toThrow();
  });
});
