import { type NutritionDay, type NutritionTarget, type NutritionTargetContent, utcMsToLocalDate } from '@noexcuse/contracts';
import type { NutritionDay as NutritionDayRow } from '../../generated/prisma/client';
import type { TargetHead } from './nutrition.repository';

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
