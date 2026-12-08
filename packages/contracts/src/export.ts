import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common';
import { ConsentSchema } from './consent';
import { CalendarEntrySchema } from './calendar';
import { ClientFlagSchema, CoachClientSchema } from './coaching';
import { FoodEntrySchema, FoodItemSchema } from './food';
import { NutritionDaySchema, NutritionTargetContentSchema, NutritionTargetSchema } from './nutrition';
import { PlanSchema } from './plan';
import { ClientSurveySchema } from './survey';
import { BodyEntrySchema } from './progress';
import { UserSchema } from './user';
import { WorkoutLogSchema } from './workout-log';

// Invite codes and their hashes are deliberately absent: they are secrets, not personal data to hand back.
const OwnInviteSchema = z.object({
  id: UuidSchema,
  coachId: UuidSchema,
  expiresAt: IsoDateTimeSchema,
  usedAt: IsoDateTimeSchema.nullable(),
  revokedAt: IsoDateTimeSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});

export const AccountExportSchema = z.object({
  exportedAt: IsoDateTimeSchema,
  user: UserSchema,
  consents: z.array(ConsentSchema),
  // flag: the coach's note about this user's health; null in a coach's own export.
  links: z.array(CoachClientSchema.extend({ flag: ClientFlagSchema.nullable() })),
  invites: z.array(OwnInviteSchema),
  // Client's own health data: current plan of each of their links, their calendar entries, workout logs, nutrition and body records.
  plans: z.array(PlanSchema),
  calendarEntries: z.array(CalendarEntrySchema),
  workoutLogs: z.array(WorkoutLogSchema),
  nutritionTargets: z.array(NutritionTargetSchema),
  ownNutritionTarget: NutritionTargetContentSchema.nullable(),
  nutritionDays: z.array(NutritionDaySchema),
  bodyEntries: z.array(BodyEntrySchema),
  survey: ClientSurveySchema.nullable(),
  userFoods: z.array(FoodItemSchema),
  foodEntries: z.array(FoodEntrySchema),
});
export type AccountExport = z.infer<typeof AccountExportSchema>;
