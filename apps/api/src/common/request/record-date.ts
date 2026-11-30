import type { LocalDate } from '@noexcuse/contracts';
import { daysBetween, todayInTimeZone } from '@noexcuse/domain';
import { ApiError } from '../errors/api-error';

const BAD_REQUEST_STATUS = 400;

// Client records describe what happened: a date after the client's local today is refused, past dates back-fill.
export function assertNotFuture(date: LocalDate, timeZone: string, now: Date): void {
  if (daysBetween(todayInTimeZone(timeZone, now), date) <= 0) return;
  throw new ApiError(BAD_REQUEST_STATUS, 'VALIDATION_FAILED', 'Request validation failed', [
    { path: 'date', message: 'must not be after today' },
  ]);
}

// The later of two local dates: a coach's read range starts no earlier than the link window.
export const laterDate = (a: LocalDate, b: LocalDate): LocalDate => (daysBetween(a, b) > 0 ? b : a);
