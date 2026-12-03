import type { LocalDate } from '@noexcuse/contracts';
import { WEEK_LENGTH_DAYS, addDays } from '@noexcuse/domain';

// Pure calendar arithmetic on LocalDate strings; no zone is involved, so results never shift with the device offset.
export const weekDays = (weekStart: LocalDate): LocalDate[] =>
  Array.from({ length: WEEK_LENGTH_DAYS }, (_, offset) => addDays(weekStart, offset));

export const weekEnd = (weekStart: LocalDate): LocalDate => addDays(weekStart, WEEK_LENGTH_DAYS - 1);

// Moves a week start by whole weeks; negative values go back in time.
export const shiftWeek = (weekStart: LocalDate, weeks: number): LocalDate =>
  addDays(weekStart, weeks * WEEK_LENGTH_DAYS);
