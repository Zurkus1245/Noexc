import {
  type LocalDate,
  type NutritionDay,
  type NutritionTarget,
  type NutritionTargetContent,
  type PutSurveyRequest,
  utcMsToLocalDate,
} from '@noexcuse/contracts';
import { ageOn, kcalNorm } from '@noexcuse/domain';
import type { NutritionDay as NutritionDayRow } from '../../generated/prisma/client';
import type { TargetHead } from './nutrition.repository';

// The automatic norm is reference only (ADR 0014): null until both the survey and a body weight exist.
export const toAutoTarget = (
  survey: PutSurveyRequest | null,
  weightKg: number | null,
  today: LocalDate,
  minKcal: number | null,
): NutritionTargetContent | null => {
  if (survey === null || weightKg === null) return null;
  const norm = kcalNorm({
    sex: survey.sex,
    ageYears: ageOn(survey.birthDate, today),
    heightCm: survey.heightCm,
    weightKg,
    goal: survey.goal,
    trainingDaysPerWeek: survey.trainingDays.length,
    minKcal,
  });
  return { ...norm, text: null };
};

// Stored content was validated by the contract on write; the JSON column is read back as stored.
export const toTarget = (
  linkId: string,
  clientId: string,
  row: Pick<TargetHead, 'version' | 'content' | 'createdAt'> | null,
  minKcalWarning: number | null,
): NutritionTarget => ({
  linkId,
  clientId,
  version: row?.version ?? 0,
  content: row === null ? null : (row.content as NutritionTargetContent),
  updatedAt: row?.createdAt.toISOString() ?? null,
  minKcalWarning,
});

export const toNutritionDay = (row: NutritionDayRow): NutritionDay => ({
  date: utcMsToLocalDate(row.date.getTime()),
  kcal: row.kcal,
  proteinG: row.proteinG.toNumber(),
  fatG: row.fatG.toNumber(),
  carbsG: row.carbsG.toNumber(),
  updatedAt: row.updatedAt.toISOString(),
});

// The client's own macros, as stored after contract validation; null when none is set.
export const toOwnTarget = (row: { content: unknown } | null): NutritionTargetContent | null =>
  row === null ? null : (row.content as NutritionTargetContent);
