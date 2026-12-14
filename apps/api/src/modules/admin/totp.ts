import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { TOTP_CODE_LENGTH } from '@noexcuse/contracts';

// RFC 6238 with the defaults every authenticator app uses: HMAC-SHA1, 30-second steps, 6 digits (ADR 0020).
const STEP_SECONDS = 30;
const MS_PER_SECOND = 1000;
// One step either side absorbs clock drift between the phone and the server.
const ALLOWED_DRIFT_STEPS = 1;
const SECRET_BYTES = 20;
const COUNTER_BYTES = 8;
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE32_BITS = 5;
const BYTE_BITS = 8;
const DYNAMIC_OFFSET_MASK = 0x0f;
const CODE_MODULUS = 10 ** TOTP_CODE_LENGTH;

export const newTotpSecret = (): Buffer => randomBytes(SECRET_BYTES);

export function toBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << BYTE_BITS) | byte;
    bits += BYTE_BITS;
    while (bits >= BASE32_BITS) {
      output += BASE32_ALPHABET[(value >>> (bits - BASE32_BITS)) & 31];
      bits -= BASE32_BITS;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (BASE32_BITS - bits)) & 31];
  return output;
}

export const stepAt = (now: Date): number => Math.floor(now.getTime() / MS_PER_SECOND / STEP_SECONDS);

// RFC 4226 §5.3: dynamic truncation of the HMAC of the step counter.
export function totpCode(secret: Buffer, step: number): string {
  const counter = Buffer.alloc(COUNTER_BYTES);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', secret).update(counter).digest();
  const offset = (hmac[hmac.length - 1] as number) & DYNAMIC_OFFSET_MASK;
  const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
  return (binary % CODE_MODULUS).toString().padStart(TOTP_CODE_LENGTH, '0');
}

// The step the code belongs to, or null. Steps up to lastStep were used already and never match again.
export function matchStep(secret: Buffer, code: string, now: Date, lastStep: number | null): number | null {
  const current = stepAt(now);
  for (let step = current - ALLOWED_DRIFT_STEPS; step <= current + ALLOWED_DRIFT_STEPS; step++) {
    if (lastStep !== null && step <= lastStep) continue;
    if (timingSafeEqual(Buffer.from(totpCode(secret, step)), Buffer.from(code))) return step;
  }
  return null;
}

// The link an authenticator app reads (Key Uri Format); issuer and label are shown in the app.
export const otpauthUri = (secret: Buffer, issuer: string, account: string): string =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${toBase32(secret)}&issuer=${encodeURIComponent(issuer)}`;
