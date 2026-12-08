import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Card, Screen, ScreenHeader, Text, WeekStrip, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { useWeekNavigation } from '../../../shared/hooks/useWeekNavigation';
import { t } from '../../../shared/i18n';
import { weekEnd } from '../../../shared/week';
import { useMe } from '../../account/hooks/useMe';
import { useSurveySchedule } from '../../survey/hooks/useSurvey';
import { CoachEntryCard } from '../components/CoachEntryCard';
import { LinksPending } from '../components/LinksPending';
import { FoodCard, WeightCard } from '../components/TodaySummaryCards';
import { OwnWeekSheet, type OwnSheet } from '../components/OwnWeekSheet';
import { TodayOwnDay } from '../components/TodayOwnDay';
import { TodayProgressLine } from '../components/TodayProgressLine';
import { useHasCoach } from '../hooks/useHasCoach';
import { useStreak } from '../hooks/useOwnSchedule';
import { useMyCalendar } from '../hooks/useClientActions';
import { formatDayHeading } from '../../../shared/format/calendar-format';
import { groupByDate, toWeekDays, weekProgress } from '../lib/week-strip';
import { isOwnEntry, ownWeekDates, pickDate } from '../lib/own-week';

const NO_TRAINING_DAYS: readonly number[] = [];

// The client's home (prototype c-today): the week at a glance, the chosen day's workout (own week with a coach
// absent, the coach's plan otherwise), food eaten against the target, the latest weight. Every block fails on its own.
export function TodayScreen() {
  const me = useMe(true);
  if (blockingError(me) !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (me.data === undefined) return <LoadingView />;
  return <Today timeZone={me.data.timezone} name={me.data.displayName} showStreak={me.data.showStreak !== false} />;
}

interface TodayProps {
  readonly timeZone: string;
  readonly name: string;
  readonly showStreak: boolean;
}

function Today({ timeZone, name, showStreak }: TodayProps) {
  const { weekStart, days, today } = useWeekNavigation(timeZone);
  const [selected, setSelected] = useState<LocalDate>(today);
  const [sheet, setSheet] = useState<OwnSheet | null>(null);
  const calendar = useMyCalendar({ from: weekStart, to: weekEnd(weekStart) });
  const hasCoach = useHasCoach();
  const streak = useStreak(showStreak);
  const survey = useSurveySchedule(true);
  // The coach may schedule or move a workout while the app is elsewhere: each focus refetches.
  useFocusEffect(
    useCallback(() => {
      void calendar.refetch();
    }, [calendar.refetch]),
  );

  const entries = calendar.data?.items ?? [];
  const entriesByDate = groupByDate(entries);
  const progress = weekProgress(entries);
  const hasOwnToday = entries.some((entry) => isOwnEntry(entry) && entry.date === today);
  const trainingDays = survey.data?.trainingDays ?? NO_TRAINING_DAYS;

  const pick = (date: LocalDate) => setSheet({ kind: 'pick', date: pickDate(date, today) });
  const fill = (templateId: string) => setSheet({ kind: 'template', templateId, date: null });
  const menu = (entry: CalendarEntry) => setSheet({ kind: 'menu', entry });

  return (
    <Screen scroll>
      <ScreenHeader
        title={t('clientToday.greeting', { name })}
        eyebrow={formatDayHeading(today)}
        trailing={<Avatar name={name} />}
      />
      {calendar.data !== undefined ? (
        <TodayProgressLine
          done={progress.done}
          total={hasCoach === false ? ownWeekDates(days, trainingDays, entries).length : progress.total}
          streak={showStreak ? (streak.data?.streak ?? null) : null}
        />
      ) : null}
      <WeekStrip days={toWeekDays(days, entriesByDate, today)} selectedKey={selected} onSelect={setSelected} />
      {blockingError(calendar) !== null ? <ApiErrorBanner error={calendar.error} onRetry={() => void calendar.refetch()} /> : null}
      {calendar.isPending ? <LoadingView /> : null}
      {calendar.data !== undefined ? (
        hasCoach === undefined ? (
          <LinksPending />
        ) : hasCoach ? (
          <DayWorkouts date={selected} today={today} entries={entriesByDate.get(selected) ?? []} />
        ) : (
          <TodayOwnDay
            weekStart={weekStart}
            days={days}
            today={today}
            selected={selected}
            entries={entries}
            hasOwnToday={hasOwnToday}
            onSelect={setSelected}
            onPick={pick}
            onMenu={menu}
            onFill={fill}
          />
        )
      ) : null}
      <FoodCard today={today} />
      <WeightCard today={today} />
      {sheet === null ? null : (
        <OwnWeekSheet sheet={sheet} today={today} trainingDays={trainingDays} onChange={setSheet} />
      )}
    </Screen>
  );
}

interface DayWorkoutsProps {
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly entries: readonly CalendarEntry[];
}

// The coach's view: the chosen day's workouts; the client's own past entries still show here.
function DayWorkouts({ date, today, entries }: DayWorkoutsProps) {
  if (entries.length === 0) {
    return (
      <Card variant="outline">
        <Text tone="muted">{t('clientToday.noWorkout')}</Text>
      </Card>
    );
  }
  return (
    <View style={styles.block}>
      {entries.map((entry) => (
        <CoachEntryCard key={entry.id} entry={entry} today={today} isToday={date === today} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
