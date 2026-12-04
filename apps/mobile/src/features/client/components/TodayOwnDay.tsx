import { StyleSheet, View } from 'react-native';
import { spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { fillableWeekStart, suggestTemplate } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { weekEnd } from '../../../shared/week';
import { useSurveySchedule } from '../../survey/hooks/useSurvey';
import { useMyCalendar } from '../hooks/useClientActions';
import { ownWeekDates } from '../lib/own-week';
import { groupByDate } from '../lib/week-strip';
import { OtherDaysCard } from './OtherDaysCard';
import { SelectedDay } from './SelectedDay';
import { WeekHint } from './WeekHint';

const NO_TRAINING_DAYS: readonly number[] = [];

interface TodayOwnDayProps {
  readonly weekStart: LocalDate;
  readonly days: readonly LocalDate[];
  readonly today: LocalDate;
  readonly selected: LocalDate;
  readonly entries: readonly CalendarEntry[];
  readonly hasOwnToday: boolean;
  readonly onSelect: (date: LocalDate) => void;
  readonly onPick: (date: LocalDate) => void;
  readonly onMenu: (entry: CalendarEntry) => void;
  readonly onFill: (templateId: string) => void;
}

// The client's own week on Today: the fill hint for an empty week, then the chosen day.
export function TodayOwnDay({
  weekStart,
  days,
  today,
  selected,
  entries,
  hasOwnToday,
  onSelect,
  onPick,
  onMenu,
  onFill,
}: TodayOwnDayProps) {
  const survey = useSurveySchedule(true);
  const trainingDays = survey.data?.trainingDays ?? NO_TRAINING_DAYS;
  // Late in the week no training day may be left: then the next week is the one to fill.
  const fillStart = fillableWeekStart(trainingDays, today);
  const fillWeek = useMyCalendar({ from: fillStart, to: weekEnd(fillStart) });
  if (blockingError(survey) !== null) return <ApiErrorBanner error={survey.error} onRetry={() => void survey.refetch()} />;
  if (survey.isPending) return <LoadingView />;

  const suggested = suggestTemplate(trainingDays.length);
  const showHint = fillWeek.data?.items.length === 0;

  return (
    <View style={styles.block}>
      {showHint ? (
        <WeekHint
          suggested={suggested}
          nextWeek={fillStart > weekStart}
          trainingDayCount={trainingDays.length}
          onFill={() => onFill(suggested.id)}
          onPickByDay={() => onPick(selected)}
        />
      ) : null}
      <SelectedDay
        date={selected}
        today={today}
        currentWeekStart={weekStart}
        weekDays={days}
        trainingDays={trainingDays}
        entries={entries.filter((entry) => entry.date === selected)}
        hasOwnToday={hasOwnToday}
        onPick={onPick}
        onMenu={onMenu}
      />
      <OtherDaysCard
        days={ownWeekDates(days, trainingDays, entries).filter((date) => date !== selected)}
        today={today}
        entriesByDate={groupByDate(entries)}
        onSelect={onSelect}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
});
