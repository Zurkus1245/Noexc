import { z } from 'zod';
import { IanaTimezoneSchema, IsoDateTimeSchema, UuidSchema, tolerantEnum } from './common';

export const ROLES = ['coach', 'client'] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

export const DISPLAY_NAME_MIN_LENGTH = 1;
export const DISPLAY_NAME_MAX_LENGTH = 80;
export const DisplayNameSchema = z.string().trim().min(DISPLAY_NAME_MIN_LENGTH).max(DISPLAY_NAME_MAX_LENGTH);

// Stable codes; labels live in the mobile i18n (stage4:coach-profile). The six directions of the trainer mockup.
export const COACH_SPECIALIZATIONS = ['strength', 'weight_loss', 'muscle_gain', 'rehab', 'functional', 'nutrition'] as const;
export const CoachSpecializationSchema = z.enum(COACH_SPECIALIZATIONS);
export type CoachSpecialization = z.infer<typeof CoachSpecializationSchema>;

export const COACH_SPECIALIZATIONS_MAX = 3;
export const COACH_EXPERIENCE_MAX_YEARS = 40;

export const CoachProfileSchema = z.object({
  specializations: z
    .array(CoachSpecializationSchema)
    .min(1)
    .max(COACH_SPECIALIZATIONS_MAX)
    .refine((values) => new Set(values).size === values.length, { error: 'Specializations must be unique' }),
  experienceYears: z.number().int().min(0).max(COACH_EXPERIENCE_MAX_YEARS),
});
export type CoachProfile = z.infer<typeof CoachProfileSchema>;

// As read from the API: a direction added later must not stop an older app from reading the profile.
export const CoachSpecializationViewSchema = tolerantEnum(COACH_SPECIALIZATIONS);
export type CoachSpecializationView = z.infer<typeof CoachSpecializationViewSchema>;
export const CoachProfileViewSchema = z.object({
  specializations: z.array(CoachSpecializationViewSchema),
  experienceYears: z.number().int().min(0),
});
export type CoachProfileView = z.infer<typeof CoachProfileViewSchema>;

// ADR 0019: a new coach is pending until the operator approves; only an approved coach creates invites.
export const COACH_APPROVALS = ['pending', 'approved', 'rejected'] as const;
export const CoachApprovalSchema = tolerantEnum(COACH_APPROVALS);
export type CoachApproval = z.infer<typeof CoachApprovalSchema>;

export const UserSchema = z.object({
  id: UuidSchema,
  role: tolerantEnum(ROLES),
  displayName: DisplayNameSchema,
  timezone: IanaTimezoneSchema,
  createdAt: IsoDateTimeSchema,
  // Coaches only: null until the profile is set. Absent for clients.
  coachProfile: CoachProfileViewSchema.nullable().optional(),
  // Coaches only. Absent for clients.
  coachApproval: CoachApprovalSchema.optional(),
  // Clients only: whether the app shows the workout streak. Absent for coaches.
  showStreak: z.boolean().optional(),
  // Clients only: whether the phone reminds one hour before a planned workout (ADR 0018). Absent for coaches.
  reminderEnabled: z.boolean().optional(),
});
export type User = z.infer<typeof UserSchema>;

// Changes the named preferences only; at least one must be named.
export const UpdatePreferencesRequestSchema = z
  .object({
    showStreak: z.boolean().optional(),
    reminderEnabled: z.boolean().optional(),
  })
  .refine(({ showStreak, reminderEnabled }) => showStreak !== undefined || reminderEnabled !== undefined, {
    error: 'Name at least one preference',
  });
export type UpdatePreferencesRequest = z.infer<typeof UpdatePreferencesRequestSchema>;

export const CreateProfileRequestSchema = z.object({
  role: RoleSchema,
  displayName: DisplayNameSchema,
  timezone: IanaTimezoneSchema,
});
export type CreateProfileRequest = z.infer<typeof CreateProfileRequestSchema>;

export const UpdateProfileRequestSchema = z
  .object({
    displayName: DisplayNameSchema.optional(),
    timezone: IanaTimezoneSchema.optional(),
  })
  .refine((value) => value.displayName !== undefined || value.timezone !== undefined, {
    error: 'At least one field must be provided',
  });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
