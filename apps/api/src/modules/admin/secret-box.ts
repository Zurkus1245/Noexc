import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// AES-256-GCM for the authenticator secrets of operators (ADR 0020): a database dump alone does not give the codes.
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const SEPARATOR = '.';

export function seal(key: Buffer, plain: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64url')).join(SEPARATOR);
}

// Throws on a wrong key or a changed value: GCM checks the tag.
export function open(key: Buffer, sealed: string): Buffer {
  const [iv, tag, body] = sealed.split(SEPARATOR).map((part) => Buffer.from(part, 'base64url'));
  if (iv === undefined || tag === undefined || body === undefined) throw new Error('Malformed sealed value');
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}
