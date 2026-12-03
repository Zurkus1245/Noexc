import { Card, Text } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { WeekDayRow } from './WeekDayRow';

interface OtherDaysCardProps {
  readonly days: readonly LocalDate[];
  readonly today: LocalDate;
  readonly entriesByDate: ReadonlyMap<LocalDate, readonly CalendarEntry[]>;
  readonly onSelect: (date: LocalDate) => void;
}

// The rest of the client's training week under the chosen day (prototype c-today); a row makes its day the chosen one.
export function OtherDaysCard({ days, today, entriesByDate, onSelect }: OtherDaysCardProps) {
  if (days.length === 0) return null;
  return (
    <Card>
      {days.map((date) => {
        const entry = entriesByDate.get(date)?.[0];
        return (
          <WeekDayRow key={date} date={date} done={entry?.dayStatus === 'done'} onPress={() => onSelect(date)}>
            {entry === undefined ? (
              <Text tone="muted">{t(date < today ? 'ownWeek.missedDay' : 'clientToday.noWorkout')}</Text>
            ) : (
              <Text>{entry.workout?.title ?? t('clientCalendar.workoutUnavailable')}</Text>
            )}
          </WeekDayRow>
        );
      })}
    </Card>
  );
}
