import type { CoachProfile, User } from '@noexcuse/contracts';
import type { User as UserRow } from '../../../generated/prisma/client';

// Coach profile is null until the coach sets it (experienceYears is written together with the specializations).
const toCoachProfile = (row: UserRow): CoachProfile | null =>
  row.experienceYears === null ? null : { specializations: row.specializations, experienceYears: row.experienceYears };

// The CHECK in the database keeps a coach's approval non-null; pending is the safe reading if it ever were not.
const coachFields = (row: UserRow) => ({ coachProfile: toCoachProfile(row), coachApproval: row.coachApproval ?? 'pending' });

// Row -> contract shape. authSubject and the search key never leave the API.
export const toUser = (row: UserRow): User => ({
  id: row.id,
  role: row.role,
  displayName: row.displayName,
  timezone: row.timezone,
  createdAt: row.createdAt.toISOString(),
  ...(row.role === 'coach' ? coachFields(row) : { showStreak: row.showStreak, reminderEnabled: row.reminderEnabled }),
});
