import { z } from 'zod';
import { IsoDateTimeSchema, LocalDateSchema, UuidSchema } from './common';
import { FoodEntrySchema } from './food';

// Coach targets and client intake share kcal; client intake allows larger macro totals (FR-NUT-001, FR-NUT-102).
export const NUTRITION_LIMITS = {
  kcalMin: 0,
  kcalMax: 10000,
  macroMinG: 0,
  targetMacroMaxG: 500,
  dayMacroMaxG: 1000,
  macroStepG: 0.1,
  textMax: 2000,
  macroTolerancePct: 10,
} as const;

const KcalSchema = z.number().int().min(NUTRITION_LIMITS.kcalMin).max(NUTRITION_LIMITS.kcalMax);
const macro = (max: number) => z.number().min(NUTRITION_LIMITS.macroMinG).max(max).multipleOf(NUTRITION_LIMITS.macroStepG);

export const NutritionTargetContentSchema = z.object({
  kcal: KcalSchema,
  proteinG: macro(NUTRITION_LIMITS.targetMacroMaxG),
  fatG: macro(NUTRITION_LIMITS.targetMacroMaxG),
  carbsG: macro(NUTRITION_LIMITS.targetMacroMaxG),
  text: z.string().trim().max(NUTRITION_LIMITS.textMax).nullable(),
});
export type NutritionTargetContent = z.infer<typeof NutritionTargetContentSchema>;

// Version 0 means the coach has set no target yet: content and updatedAt are null only then.
// minKcalWarning is the specialist-approved threshold, or null while none is approved (BR-NUT-001).
export const NutritionTargetSchema = z.object({
  linkId: UuidSchema,
  clientId: UuidSchema,
  version: z.number().int().min(0),
  content: NutritionTargetContentSchema.nullable(),
  updatedAt: IsoDateTimeSchema.nullable(),
  minKcalWarning: z.number().int().positive().nullable(),
});
export type NutritionTarget = z.infer<typeof NutritionTargetSchema>;

export const PutNutritionTargetRequestSchema = z.object({
  baseVersion: z.number().int().min(0),
  content: NutritionTargetContentSchema,
});
export type PutNutritionTargetRequest = z.infer<typeof PutNutritionTargetRequestSchema>;

export const NutritionDayValuesSchema = z.object({
  kcal: KcalSchema,
  proteinG: macro(NUTRITION_LIMITS.dayMacroMaxG),
  fatG: macro(NUTRITION_LIMITS.dayMacroMaxG),
  carbsG: macro(NUTRITION_LIMITS.dayMacroMaxG),
});
export type NutritionDayValues = z.infer<typeof NutritionDayValuesSchema>;

export const NutritionDaySchema = NutritionDayValuesSchema.extend({
  date: LocalDateSchema,
  updatedAt: IsoDateTimeSchema,
});
export type NutritionDay = z.infer<typeof NutritionDaySchema>;

// A client without a coach may replace the automatic norm with own macros (ADR 0014); null content returns to the automatic norm.
// Its kcal is 4P + 4C + 9F of the macros, like a coach target; the client is its only writer, so it carries no version.
// The response has the same shape: the stored content.
export const PutOwnNutritionTargetRequestSchema = z.object({ content: NutritionTargetContentSchema.nullable() });
export type PutOwnNutritionTargetRequest = z.infer<typeof PutOwnNutritionTargetRequestSchema>;

// autoTarget is a reference norm from the client's survey and latest weight (null until both exist); not medical advice.
// ownTarget is the client's own macros (null when none is set).
export const ClientNutritionResponseSchema = z.object({
  targets: z.array(NutritionTargetSchema),
  autoTarget: NutritionTargetContentSchema.nullable(),
  ownTarget: NutritionTargetContentSchema.nullable(),
  days: z.array(NutritionDaySchema),
  entries: z.array(FoodEntrySchema),
  minKcalWarning: z.number().int().positive().nullable(),
});
export type ClientNutritionResponse = z.infer<typeof ClientNutritionResponseSchema>;

export const CoachNutritionResponseSchema = z.object({
  target: NutritionTargetSchema,
  days: z.array(NutritionDaySchema),
  entries: z.array(FoodEntrySchema),
});
export type CoachNutritionResponse = z.infer<typeof CoachNutritionResponseSchema>;
