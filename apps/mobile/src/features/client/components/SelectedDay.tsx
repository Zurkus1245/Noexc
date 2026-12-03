import { StyleSheet, View } from 'react-native';
import { Card, Text, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { isOwnEntry, isTrainingDay, dayTitle, nextTrainingDay } from '../lib/own-week';
import { DayWorkoutCard } from './DayWorkoutCard';
import { EmptyDayCard } from './EmptyDayCard';
import { OwnEntryCard } from './OwnEntryCard';
import { RestDayCard } from './RestDayCard';

interface SelectedDayProps {
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly currentWeekStart: LocalDate;
  readonly weekDays: readonly LocalDate[];
  readonly trainingDays: readonly number[];
  readonly entries: readonly CalendarEntry[];
  readonly hasOwnToday: boolean;
  readonly onPick: (date: LocalDate) => void;
  readonly onMenu: (entry: CalendarEntry) => void;
}

// The chosen day of the client's own week: its workout, or what the day is (training to fill, missed, rest).
export function SelectedDay({
  date,
  today,
  currentWeekStart,
  weekDays,
  trainingDays,
  entries,
  hasOwnToday,
  onPick,
  onMenu,
}: SelectedDayProps) {
  const isToday = date === today;
  const isPast = date < today;
  const caption = isToday ? t('ownWeek.todayCaption', { day: dayTitle(date) }) : dayTitle(date);

  return (
    <View style={styles.block}>
      <Text variant="caption" tone="muted">
        {caption}
      </Text>
      {entries.length > 0 ? (
        entries.map((entry) =>
          isOwnEntry(entry) ? (
            <OwnEntryCard
              key={entry.id}
              entry={entry}
              today={today}
              currentWeekStart={currentWeekStart}
              hasOwnToday={hasOwnToday}
              onMenu={() => onMenu(entry)}
            />
          ) : (
            <DayWorkoutCard key={entry.id} entry={entry} isToday={isToday} />
          ),
        )
      ) : (
        <EmptyDay
          isPast={isPast}
          isTrainingDay={isTrainingDay(date, trainingDays)}
          nextDay={nextTrainingDay(date, weekDays, trainingDays)}
          onPick={() => onPick(date)}
        />
      )}
    </View>
  );
}

interface EmptyDayProps {
  readonly isPast: boolean;
  readonly isTrainingDay: boolean;
  readonly nextDay: LocalDate | null;
  readonly onPick: () => void;
}

function EmptyDay({ isPast, isTrainingDay: training, nextDay, onPick }: EmptyDayProps) {
  if (training && !isPast) return <EmptyDayCard onPick={onPick} />;
  if (training) {
    return (
      <Card>
        <Text variant="heading">{t('ownWeek.missedDay')}</Text>
        <Text tone="muted">{t('ownWeek.missedDayHint')}</Text>
      </Card>
    );
  }
  return <RestDayCard nextDay={nextDay} onAdd={isPast ? null : onPick} />;
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
