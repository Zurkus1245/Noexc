import { randomBytes } from 'node:crypto';
import { BACKUP_CODE_COUNT } from '@noexcuse/contracts';
import type { KeyedHasher } from '../../common/hashing/keyed-hasher';

// ADR 0023: 40 random bits each, in lower-case base32, shown as "xxxx-xxxx".
const CODE_BYTES = 5;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
const BITS_PER_CHAR = 5;
const HALF = 4;

function newCode(): string {
  const value = BigInt(`0x${randomBytes(CODE_BYTES).toString('hex')}`);
  let code = '';
  for (let shift = CODE_BYTES * 8 - BITS_PER_CHAR; shift >= 0; shift -= BITS_PER_CHAR) {
    code += ALPHABET[Number((value >> BigInt(shift)) & 31n)];
  }
  return code;
}

export const hashBackupCode = (hasher: KeyedHasher, normalized: string): string => hasher.hash('operator-backup-code', normalized);

// Codes as shown once, and their hashes to store.
export function newBackupCodes(hasher: KeyedHasher): { shown: string[]; hashes: string[] } {
  const codes = Array.from({ length: BACKUP_CODE_COUNT }, newCode);
  return {
    shown: codes.map((code) => `${code.slice(0, HALF)}-${code.slice(HALF)}`),
    hashes: codes.map((code) => hashBackupCode(hasher, code)),
  };
}
