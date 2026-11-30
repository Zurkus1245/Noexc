import { type LocalDate, localDateToUtcMs } from '@noexcuse/contracts';

// Calendar dates are stored as @db.Date: midnight UTC of the local calendar date.
export const toDbDate = (date: LocalDate): Date => new Date(localDateToUtcMs(date));
