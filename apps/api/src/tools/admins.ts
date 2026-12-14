// Operator command for the admin app (ADR 0020). Built with `pnpm admins:build`, run on the server with its environment:
//   add <email>      makes the address an operator and prints its authenticator secret and backup codes once
//   remove <email>   ends the address's operator access at its next request
//   list             prints the operators' addresses
// The secret goes only to this terminal; add it to an authenticator app by the otpauth link or by typing it in.
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { EmailAddressSchema } from '@noexcuse/contracts';
import { type AppConfig, loadConfig } from '../config/config';
import { PrismaClient } from '../generated/prisma/client';
import { searchPath } from '../common/prisma/prisma.service';
import { KeyedHasher } from '../common/hashing/keyed-hasher';
import { newBackupCodes } from '../modules/admin/backup-codes';
import { seal } from '../modules/admin/secret-box';
import { newTotpSecret, otpauthUri, toBase32 } from '../modules/admin/totp';

const ISSUER = 'GymBro Admin';
const USAGE = 'Usage: admins add <email> | remove <email> | list';

const print = (value: unknown): void => {
  process.stdout.write(`${JSON.stringify(value)}\n`);
};

function createPrisma(config: AppConfig): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: config.databaseUrl, options: `-c search_path=${searchPath(config.databaseSchema)}` }, { schema: config.databaseSchema }),
  });
}

// The address gets the same subject as at its first email sign-in, so an operator who also uses the app is one person.
async function add(prisma: PrismaClient, config: AppConfig, key: Buffer, email: string): Promise<void> {
  const { subject } = await prisma.emailIdentity.upsert({ where: { email }, create: { email, subject: randomUUID() }, update: {} });
  const secret = newTotpSecret();
  await prisma.operator.upsert({
    where: { subject },
    create: { subject, totpSecret: seal(key, secret) },
    update: { totpSecret: seal(key, secret), totpLastStep: null },
  });
  const { shown, hashes } = newBackupCodes(new KeyedHasher(config));
  await prisma.$transaction([
    prisma.operatorBackupCode.deleteMany({ where: { operatorSubject: subject } }),
    prisma.operatorBackupCode.createMany({ data: hashes.map((codeHash) => ({ operatorSubject: subject, codeHash })) }),
  ]);
  print({ email, secret: toBase32(secret), otpauth: otpauthUri(secret, ISSUER, email), backupCodes: shown });
}

async function remove(prisma: PrismaClient, email: string): Promise<void> {
  const identity = await prisma.emailIdentity.findUnique({ where: { email } });
  const { count } = await prisma.operator.deleteMany({ where: { subject: identity?.subject ?? '' } });
  if (count === 0) throw new Error(`${email} is not an operator`);
  await prisma.authSession.deleteMany({ where: { subject: identity?.subject ?? '', secondFactor: true } });
  await prisma.operatorBackupCode.deleteMany({ where: { operatorSubject: identity?.subject ?? '' } });
  print({ email, removed: true });
}

async function list(prisma: PrismaClient): Promise<void> {
  const operators = await prisma.operator.findMany({ orderBy: { createdAt: 'asc' } });
  const identities = await prisma.emailIdentity.findMany({ where: { subject: { in: operators.map((row) => row.subject) } } });
  for (const identity of identities) print({ email: identity.email });
  print({ operators: operators.length });
}

async function main(): Promise<void> {
  const [command, rawEmail] = process.argv.slice(2);
  const config = loadConfig(process.env);
  if (config.admin === null) throw new Error('Set ADMIN_TOTP_KEY first');
  const email = EmailAddressSchema.safeParse(rawEmail);
  const prisma = createPrisma(config);
  try {
    if (command === 'add' && email.success) await add(prisma, config, config.admin.totpKey, email.data);
    else if (command === 'remove' && email.success) await remove(prisma, email.data);
    else if (command === 'list') await list(prisma);
    else throw new Error(USAGE);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
