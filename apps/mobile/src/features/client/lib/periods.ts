import type { LocalDate } from '@noexcuse/contracts';
import { addDays } from '@noexcuse/domain';

// Progress charts show the last N days; `all` is the whole loaded range.
export const PERIOD_DAYS = { '4w': 28, '3m': 91, all: null } as const;
export type Period = keyof typeof PERIOD_DAYS;

// First date a period shows, or null for `all`.
export const periodStart = (today: LocalDate, period: Period): LocalDate | null => {
  const days = PERIOD_DAYS[period];
  return days === null ? null : addDays(today, -days);
};
