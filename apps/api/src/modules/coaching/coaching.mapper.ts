import type {
  AccountExport,
  ClientLinkSummary,
  ClientStatus,
  CoachClient,
  CoachClientSummary,
  CoachSpecialization,
} from '@noexcuse/contracts';
import type {
  CoachClient as CoachClientRow,
  Invite as InviteRow,
} from '../../generated/prisma/client';

// Row -> contract shape. Invite code hashes never leave the API.
export const toCoachClient = (row: CoachClientRow): CoachClient => ({
  id: row.id,
  coachId: row.coachId,
  clientId: row.clientId,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  endedAt: row.endedAt?.toISOString() ?? null,
  endedBy: row.endedBy,
});

// The flag describes the client's health: it is in the client's own export, never in the coach's.
export const toExportedLink = (row: CoachClientRow, userId: string): AccountExport['links'][number] => ({
  ...toCoachClient(row),
  flag: row.clientId === userId ? row.flag : null,
});

export const toOwnInvite = (
  row: Pick<InviteRow, 'id' | 'coachId' | 'expiresAt' | 'usedAt' | 'revokedAt' | 'createdAt'>,
): AccountExport['invites'][number] => ({
  id: row.id,
  coachId: row.coachId,
  expiresAt: row.expiresAt.toISOString(),
  usedAt: row.usedAt?.toISOString() ?? null,
  revokedAt: row.revokedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

// Only open links are listed to a coach, and an open link always has its client (DB check constraint).
export const toClientSummary = (
  row: CoachClientRow,
  client: { displayName: string },
  clientStatus: ClientStatus | null,
): CoachClientSummary => {
  if (row.clientId === null) throw new Error(`open link ${row.id} has no client`);
  return {
    id: row.id,
    clientId: row.clientId,
    displayName: client.displayName,
    status: row.status,
    clientStatus,
    // Health data, like the status: hidden together with it.
    flag: clientStatus === null ? null : row.flag,
    createdAt: row.createdAt.toISOString(),
  };
};

// The coach's display name is null when the coach deleted their account (coach is undefined).
export const toClientLinkSummary = (
  row: CoachClientRow,
  coach: { displayName: string; specializations: CoachSpecialization[] } | undefined,
): ClientLinkSummary => ({
  id: row.id,
  coachId: row.coachId,
  coachDisplayName: coach?.displayName ?? null,
  coachSpecializations: coach?.specializations ?? [],
  status: row.status,
  createdAt: row.createdAt.toISOString(),
});
