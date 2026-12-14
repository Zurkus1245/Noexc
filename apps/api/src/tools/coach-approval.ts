// Operator command for coach applications (ADR 0019), until the admin app replaces it. Built with `pnpm coaches:build`,
// run on the server with its environment:
//   pending            lists open applications: id, name, sign-in email, specializations, experience
//   approve <userId>   approves a pending application
//   reject <userId>    rejects a pending application
// Only a pending application changes; an approved coach with clients is the admin app's case.
import { PrismaPg } from '@prisma/adapter-pg';
import { UuidSchema } from '@noexcuse/contracts';
import { loadConfig } from '../config/config';
import { type CoachApproval, PrismaClient } from '../generated/prisma/client';
import { searchPath } from '../common/prisma/prisma.service';

const DECISIONS: Readonly<Record<string, CoachApproval>> = { approve: 'approved', reject: 'rejected' };
const USAGE = 'Usage: coaches pending | approve <userId> | reject <userId>';

function createPrisma(): PrismaClient {
  const config = loadConfig(process.env);
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: config.databaseUrl, options: `-c search_path=${searchPath(config.databaseSchema)}` }, { schema: config.databaseSchema }),
  });
}

async function listPending(prisma: PrismaClient): Promise<void> {
  const coaches = await prisma.user.findMany({
    where: { coachApproval: 'pending' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, authSubject: true, displayName: true, specializations: true, experienceYears: true, createdAt: true },
  });
  const identities = await prisma.emailIdentity.findMany({ where: { subject: { in: coaches.map((coach) => coach.authSubject) } } });
  const emailOf = new Map(identities.map((identity) => [identity.subject, identity.email]));
  for (const { authSubject, ...coach } of coaches) {
    process.stdout.write(`${JSON.stringify({ ...coach, email: emailOf.get(authSubject) ?? null })}
`);
  }
  process.stdout.write(`${JSON.stringify({ pending: coaches.length })}
`);
}

async function decide(prisma: PrismaClient, userId: string, decision: CoachApproval): Promise<void> {
  const { count } = await prisma.user.updateMany({ where: { id: userId, coachApproval: 'pending' }, data: { coachApproval: decision } });
  if (count === 0) throw new Error(`No pending coach application with id ${userId}`);
  process.stdout.write(`${JSON.stringify({ userId, coachApproval: decision })}
`);
}

async function main(): Promise<void> {
  const [command, userId] = process.argv.slice(2);
  const decision = command === undefined ? undefined : DECISIONS[command];
  const prisma = createPrisma();
  try {
    if (command === 'pending') await listPending(prisma);
    else if (decision !== undefined && UuidSchema.safeParse(userId).success) await decide(prisma, userId as string, decision);
    else throw new Error(USAGE);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
