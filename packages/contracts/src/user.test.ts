import { describe, expect, it } from 'vitest';
import { COACH_SPECIALIZATIONS, CoachProfileSchema, UpdatePreferencesRequestSchema, UserSchema } from './user';

const profile = { specializations: ['strength', 'nutrition'], experienceYears: 5 };

describe('CoachProfileSchema', () => {
  it('accepts one to three unique specializations and experience from 0 to 40', () => {
    expect(CoachProfileSchema.parse(profile)).toEqual(profile);
    expect(CoachProfileSchema.safeParse({ specializations: ['rehab'], experienceYears: 0 }).success).toBe(true);
    expect(CoachProfileSchema.safeParse({ specializations: COACH_SPECIALIZATIONS.slice(0, 3), experienceYears: 40 }).success).toBe(true);
  });

  it('refuses none, more than three, duplicates, unknown codes and experience out of range', () => {
    expect(CoachProfileSchema.safeParse({ ...profile, specializations: [] }).success).toBe(false);
    expect(CoachProfileSchema.safeParse({ ...profile, specializations: COACH_SPECIALIZATIONS.slice(0, 4) }).success).toBe(false);
    expect(CoachProfileSchema.safeParse({ ...profile, specializations: ['strength', 'strength'] }).success).toBe(false);
    expect(CoachProfileSchema.safeParse({ ...profile, specializations: ['yoga'] }).success).toBe(false);
    expect(CoachProfileSchema.safeParse({ ...profile, experienceYears: 41 }).success).toBe(false);
    expect(CoachProfileSchema.safeParse({ ...profile, experienceYears: -1 }).success).toBe(false);
    expect(CoachProfileSchema.safeParse({ ...profile, experienceYears: 1.5 }).success).toBe(false);
  });
});

describe('UserSchema coachProfile', () => {
  const user = {
    id: '123e4567-e89b-42d3-a456-426614174000',
    role: 'coach',
    displayName: 'Coach',
    timezone: 'Europe/Berlin',
    createdAt: '2026-11-01T10:00:00.000Z',
  };

  it('accepts a coach without a profile yet, a coach with one, and a client without the field', () => {
    expect(UserSchema.parse({ ...user, coachProfile: null }).coachProfile).toBeNull();
    expect(UserSchema.parse({ ...user, coachProfile: profile }).coachProfile).toEqual(profile);
    expect(UserSchema.parse({ ...user, role: 'client' })).not.toHaveProperty('coachProfile');
  });
});

describe('UserSchema showStreak', () => {
  const client = {
    id: '123e4567-e89b-42d3-a456-426614174000',
    role: 'client',
    displayName: 'Client',
    timezone: 'Europe/Berlin',
    createdAt: '2026-11-01T10:00:00.000Z',
  };

  it('accepts a client with the streak on or off, and a client without the field', () => {
    expect(UserSchema.parse({ ...client, showStreak: true }).showStreak).toBe(true);
    expect(UserSchema.parse({ ...client, showStreak: false }).showStreak).toBe(false);
    expect(UserSchema.parse(client)).not.toHaveProperty('showStreak');
  });

  it('refuses a streak flag that is not a boolean', () => {
    expect(UserSchema.safeParse({ ...client, showStreak: 'yes' }).success).toBe(false);
  });
});

describe('UpdatePreferencesRequestSchema', () => {
  it('accepts either preference alone and refuses an empty body', () => {
    expect(UpdatePreferencesRequestSchema.safeParse({ showStreak: false }).success).toBe(true);
    expect(UpdatePreferencesRequestSchema.safeParse({ reminderEnabled: true }).success).toBe(true);
    expect(UpdatePreferencesRequestSchema.safeParse({}).success).toBe(false);
    expect(UpdatePreferencesRequestSchema.safeParse({ reminderEnabled: 'yes' }).success).toBe(false);
  });
});
