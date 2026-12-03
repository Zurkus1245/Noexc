import type { BodyEntry, BodyEntryValues } from '@noexcuse/contracts';

// The PUT replaces the whole day: a weight-only save must carry the other measurements the day already has.
export const withWeight = (existing: BodyEntry | null, weightKg: number): BodyEntryValues => ({
  weightKg,
  waistCm: existing?.waistCm ?? null,
  chestCm: existing?.chestCm ?? null,
  hipsCm: existing?.hipsCm ?? null,
  bicepsCm: existing?.bicepsCm ?? null,
});
