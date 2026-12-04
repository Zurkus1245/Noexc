import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Card, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { useWeekNavigation } from '../../../shared/hooks/useWeekNavigation';
import { t } from '../../../shared/i18n';
import { weekEnd } from '../../../shared/week';
import { useMe } from '../../account/hooks/useMe';
import { formatWeekRange } from '../../../shared/format/calendar-format';
import { useWorkoutStart } from '../hooks/useWorkoutStart';
import { groupByDate } from '../lib/week-strip';
import { useMyCalendar } from '../hooks/useClientActions';
import { useHasCoach } from '../hooks/useHasCoach';
import { useSurveySchedule } from '../../survey/hooks/useSurvey';
import { OwnWeekSheet, type OwnSheet } from '../components/OwnWeekSheet';
import { ProgramOwnSection } from '../components/ProgramOwnSection';
import { WeekDayRow } from '../components/WeekDayRow';
import { buildableDay, isTrainingDay, loggedDates } from '../lib/own-week';

// The Program tab (prototype c-program): "Моя неделя" lists every day with its workout. A workout row starts,
// continues or views its log; other rows open the Today tab, where the day can be chosen. Solo clients also build
// workouts and pick templates here; the plan from the coach is offered only with a coach.
export function CalendarScreen() {
  const me = useMe(true);

  if (blockingError(me) !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (me.data === undefined) return <LoadingView />;

  return <WeekCalendar timeZone={me.data.timezone} />;
}

interface WeekCalendarProps {
  readonly timeZone: string;
}

function WeekCalendar({ timeZone }: WeekCalendarProps) {
  const router = useRouter();
  const { weekStart, days, today, prev, next } = useWeekNavigation(timeZone);
  const calendar = useMyCalendar({ from: weekStart, to: weekEnd(weekStart) });
  const hasCoach = useHasCoach();
  const survey = useSurveySchedule(true);
  const [sheet, setSheet] = useState<OwnSheet | null>(null);
  const trainingDays = survey.data?.trainingDays ?? [];

  // Entries can change while the app is in the background or on another screen, so each focus refetches the week.
  useFocusEffect(
    useCallback(() => {
      void calendar.refetch();
    }, [calendar.refetch]),
  );

  const entriesByDate = groupByDate(calendar.data?.items ?? []);
  return (
    <Screen scroll>
      <ScreenHeader title={t('tabs.program')} eyebrow={formatWeekRange(weekStart, weekEnd(weekStart))} />
      <Card>
        <Text variant="heading">{t('program.myWeek')}</Text>
        {days.map((date) => (
          <WeekRow
            key={date}
            date={date}
            entries={entriesByDate.get(date) ?? []}
            isToday={date === today}
            isSkipped={hasCoach === false && date < today}
            isRestDay={hasCoach === false && survey.data !== undefined && !isTrainingDay(date, trainingDays)}
          />
        ))}
      </Card>
      {blockingError(calendar) !== null ? <ApiErrorBanner error={calendar.error} onRetry={() => void calendar.refetch()} /> : null}
      {calendar.isPending ? <ActivityIndicator accessibilityLabel={t('common.loading')} /> : null}
      {hasCoach === true ? (
        <Button label={t('program.openPlan')} variant="secondary" onPress={() => router.navigate('/plan')} />
      ) : null}
      {hasCoach === false ? (
        <ProgramOwnSection
          buildDate={calendar.data !== undefined ? buildableDay(days, today, loggedDates(calendar.data.items)) : null}
          trainingDayCount={trainingDays.length}
          onSelectTemplate={(templateId) => setSheet({ kind: 'template', templateId, date: null })}
        />
      ) : null}
      <View style={styles.navigation}>
        <Button label={t('clientCalendar.prevWeek')} variant="secondary" onPress={prev} style={styles.navButton} />
        <Button label={t('clientCalendar.nextWeek')} variant="secondary" onPress={next} style={styles.navButton} />
      </View>
      {sheet === null ? null : (
        <OwnWeekSheet sheet={sheet} today={today} trainingDays={trainingDays} onChange={setSheet} />
      )}
    </Screen>
  );
}

interface WeekRowProps {
  readonly date: LocalDate;
  readonly entries: readonly CalendarEntry[];
  readonly isToday: boolean;
  // A past day of the client's own week that had no workout.
  readonly isSkipped: boolean;
  // A day the client did not choose for training; with a coach every day is the coach's to fill.
  readonly isRestDay: boolean;
}

function WeekRow({ date, entries, isToday, isSkipped, isRestDay }: WeekRowProps) {
  const [entry] = entries;
  if (entry === undefined) {
    return (
      <WeekDayRow date={date}>
        <Text tone="muted">{t(isRestDay ? 'ownWeek.restDay' : isSkipped ? 'ownWeek.missedDay' : 'clientToday.noWorkout')}</Text>
      </WeekDayRow>
    );
  }
  return <WorkoutRow date={date} entry={entry} isToday={isToday} />;
}

interface WorkoutRowProps {
  readonly date: LocalDate;
  readonly entry: CalendarEntry;
  readonly isToday: boolean;
}

function WorkoutRow({ date, entry, isToday }: WorkoutRowProps) {
  const router = useRouter();
  const flow = useWorkoutStart(entry, isToday);
  const onPress = flow.action === null ? () => router.navigate('/today') : flow.run;
  return (
    <>
      <WeekDayRow date={date} done={entry.dayStatus === 'done'} onPress={onPress}>
        <Text>{entry.workout?.title ?? t('clientCalendar.workoutUnavailable')}</Text>
      </WeekDayRow>
      {flow.isError ? <ApiErrorBanner error={flow.error} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  navigation: { flexDirection: 'row', gap: spacing.sm },
  navButton: { flex: 1, paddingHorizontal: spacing.md },
});
