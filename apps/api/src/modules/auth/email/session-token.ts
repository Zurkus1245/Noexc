import { createHash, randomBytes } from 'node:crypto';
import { UuidSchema } from '@noexcuse/contracts';

const SECRET_BYTES = 32;
const SEPARATOR = '.';

// The secret has 256 random bits, so a plain SHA-256 is enough to store it: there is nothing to guess.
export const hashSecret = (secret: string): string => createHash('sha256').update(secret).digest('hex');

export const newSecret = (): string => randomBytes(SECRET_BYTES).toString('base64url');

export const formatRefreshToken = (sessionId: string, secret: string): string => `${sessionId}${SEPARATOR}${secret}`;

export function parseRefreshToken(token: string): { sessionId: string; secret: string } | null {
  const [sessionId, secret, ...rest] = token.split(SEPARATOR);
  const id = UuidSchema.safeParse(sessionId);
  if (!id.success || rest.length > 0 || secret === undefined || secret === '') return null;
  return { sessionId: id.data, secret };
}
