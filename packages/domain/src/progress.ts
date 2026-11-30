import { BODY_MEASUREMENTS, type BodyEntryValues, type BodyMeasurement } from '@noexcuse/contracts';

export type BodyDeltas = Record<BodyMeasurement, number | null>;

// Rounds away float noise: values are on a 0.1 step, so a difference has one decimal.
const roundTenth = (value: number): number => Math.round(value * 10) / 10;

// Change of each measurement to the next older entry that has it; entries come newest first.
export function bodyDeltas(entries: readonly BodyEntryValues[]): BodyDeltas[] {
  return entries.map((entry, index) => {
    const older = entries.slice(index + 1);
    return Object.fromEntries(
      BODY_MEASUREMENTS.map((key) => {
        const current = entry[key];
        const previous = older.find((candidate) => candidate[key] !== null)?.[key] ?? null;
        return [key, current === null || previous === null ? null : roundTenth(current - previous)];
      }),
    ) as BodyDeltas;
  });
}
