import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Screen, ScreenHeader, Text, colors, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { useWeekNavigation } from '../../../shared/hooks/useWeekNavigation';
import { t } from '../../../shared/i18n';
import { weekEnd } from '../../../shared/week';
import { useMe } from '../../account/hooks/useMe';
import { formatWeekRange } from '../../../shared/format/calendar-format';
import { useWorkoutStart } from '../hooks/useWorkoutStart';
import { groupByDate, weekdayLabel } from '../lib/week-strip';
import { useMyCalendar } from '../hooks/useClientActions';

const WEEKDAY_WIDTH = 36;
const ROW_ICON_SIZE = 20;

// The Program tab (prototype c-program): "Моя неделя" lists every day with its workout. A workout row starts,
// continues or views its log; other rows open the Today tab, where the day can be chosen.
export function CalendarScreen() {
  const me = useMe(true);

  if (me.isError) {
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
          <WeekRow key={date} date={date} entries={entriesByDate.get(date) ?? []} isToday={date === today} />
        ))}
      </Card>
      {calendar.isError ? <ApiErrorBanner error={calendar.error} onRetry={() => void calendar.refetch()} /> : null}
      {calendar.isPending ? <ActivityIndicator accessibilityLabel={t('common.loading')} /> : null}
      <Button label={t('program.openPlan')} variant="secondary" onPress={() => router.navigate('/plan')} />
      <View style={styles.navigation}>
        <Button label={t('clientCalendar.prevWeek')} variant="secondary" onPress={prev} style={styles.navButton} />
        <Button label={t('clientCalendar.nextWeek')} variant="secondary" onPress={next} style={styles.navButton} />
      </View>
    </Screen>
  );
}

interface WeekRowProps {
  readonly date: LocalDate;
  readonly entries: readonly CalendarEntry[];
  readonly isToday: boolean;
}

function WeekRow({ date, entries, isToday }: WeekRowProps) {
  const [entry] = entries;
  if (entry === undefined) {
    return (
      <RowFrame weekday={weekdayLabel(date)}>
        <Text tone="muted">{t('clientToday.noWorkout')}</Text>
      </RowFrame>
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
  const done = entry.dayStatus === 'done';
  const onPress = flow.action === null ? () => router.navigate('/today') : flow.run;
  return (
    <>
      <RowFrame
        weekday={weekdayLabel(date)}
        onPress={onPress}
        trailing={done ? <Icon name="check" size={ROW_ICON_SIZE} color={colors.accent} /> : <Icon name="chev" size={ROW_ICON_SIZE} color={colors.textMuted} />}
      >
        <Text>{entry.workout?.title ?? t('clientCalendar.workoutUnavailable')}</Text>
      </RowFrame>
      {flow.isError ? <ApiErrorBanner error={flow.error} /> : null}
    </>
  );
}

interface RowFrameProps {
  readonly weekday: string;
  readonly children: ReactNode;
  readonly onPress?: () => void;
  readonly trailing?: ReactNode;
}

// One day of the week. Without onPress the row is plain text: an empty day has nothing to open.
function RowFrame({ weekday, children, onPress, trailing }: RowFrameProps) {
  const content = (
    <View style={styles.row}>
      <Text variant="label" tone="muted" style={styles.weekday}>
        {weekday}
      </Text>
      <View style={styles.title}>{children}</View>
      {trailing}
    </View>
  );
  if (onPress === undefined) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  navigation: { flexDirection: 'row', gap: spacing.sm },
  navButton: { flex: 1, paddingHorizontal: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  weekday: { width: WEEKDAY_WIDTH },
  title: { flex: 1 },
});
