import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Sheet, Text, colors, spacing } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { fillableWeekStart, layOutTemplate, startOfWeek, templateMinutes, type ProgramTemplate } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t, tPlural } from '../../../shared/i18n';
import { weekEnd } from '../../../shared/week';
import { useMyCalendar } from '../hooks/useClientActions';
import { useScheduleWorkouts } from '../hooks/useOwnSchedule';
import {
  LEVEL_LABEL,
  createEntryIds,
  dayAccusative,
  loggedDates,
  ownUnloggedDates,
  scheduleRequest,
} from '../lib/own-week';
import { weekdayLabel } from '../lib/week-strip';

const BACK_ICON_SIZE = 20;
const DAYS_MAX_HEIGHT = 220;

interface TemplateSheetProps {
  readonly template: ProgramTemplate;
  // The day picked from the pick sheet; null when the template fills the whole week.
  readonly date: LocalDate | null;
  readonly trainingDays: readonly number[];
  readonly today: LocalDate;
  readonly onBack?: () => void;
  readonly onClose: () => void;
}

// A template applied to the fillable week (or to one day). The week is the one the server fills next: the current
// one while it still has a training day from today on, otherwise the next one.
export function TemplateSheet({ template, date, trainingDays, today, onBack, onClose }: TemplateSheetProps) {
  const weekStart = fillableWeekStart(trainingDays, today);
  const calendar = useMyCalendar({ from: weekStart, to: weekEnd(weekStart) });
  const schedule = useScheduleWorkouts();
  // Retrying the same content sends the same entry ids, so the server replays instead of adding days.
  const entryIds = useRef(createEntryIds(randomUUID)).current;
  const [dayIndex, setDayIndex] = useState(0);

  const entries = calendar.data?.items ?? [];
  const locked = loggedDates(entries);
  const unlogged = ownUnloggedDates(entries);
  const layout =
    calendar.data !== undefined && trainingDays.length > 0
      ? layOutTemplate({ template, trainingDays, weekStart, today, lockedDates: locked })
      : [];
  const replaced = layout.filter((assignment) => unlogged.has(assignment.date)).length;
  const busy = schedule.isPending || calendar.data === undefined;
  const dayWorkout = template.workouts[dayIndex];
  const nextWeek = weekStart > startOfWeek(today);

  const applyWeek = () => schedule.mutate(scheduleRequest(template, layout, entryIds), { onSuccess: onClose });
  const applyDay = () => {
    if (date === null || dayWorkout === undefined) return;
    schedule.mutate(scheduleRequest(template, [{ date, workoutKey: dayWorkout.key }], entryIds), { onSuccess: onClose });
  };

  const layoutText = layoutSummary(template, layout, trainingDays, calendar.data !== undefined);
  const selectable = date !== null && template.workouts.length > 1;
  const dayLabel =
    date === null || dayWorkout === undefined
      ? ''
      : [t('ownWeek.applyDay', { day: dayAccusative(date) }), selectable ? dayWorkout.title : null].filter(Boolean).join(' · ');

  return (
    <Sheet visible title={template.name} onClose={onClose}>
      {onBack === undefined ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel={t('ownWeek.back')} onPress={onBack} style={styles.back}>
          <Icon name="back" size={BACK_ICON_SIZE} color={colors.textMuted} />
          <Text tone="muted">{t('ownWeek.back')}</Text>
        </Pressable>
      )}
      <Text variant="caption" tone="muted">
        {t('ownWeek.templateSource', {
          level: t(LEVEL_LABEL[template.level]),
          perWeek: String(template.daysPerWeek),
          minutes: String(templateMinutes(template)),
          source: template.source,
        })}
      </Text>
      <Text>{template.summary}</Text>
      <ScrollView style={styles.days} contentContainerStyle={styles.daysContent}>
        {template.workouts.map((workout, index) => {
          const selected = selectable && index === dayIndex;
          const day = (
            <Card variant={selected ? 'accent' : undefined}>
              <Text variant="label">{workout.title}</Text>
              <Text variant="caption" tone="muted">
                {workout.exercises.map((exercise) => `${exercise.name} ${exercise.sets}×${exercise.repsMin}`).join(' · ')}
              </Text>
            </Card>
          );
          if (!selectable) return <View key={workout.key}>{day}</View>;
          return (
            <Pressable key={workout.key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setDayIndex(index)}>
              {day}
            </Pressable>
          );
        })}
      </ScrollView>
      <Card>
        <Text variant="label">{nextWeek ? t('ownWeek.layoutNextWeek') : t('ownWeek.layoutTitle')}</Text>
        <Text variant="caption">{layoutText}</Text>
        {replaced > 0 ? (
          <Text variant="caption" tone="muted">
            {`${tPlural('ownWeek.replaces', replaced)} ${t('ownWeek.keepLogged')}`}
          </Text>
        ) : null}
      </Card>
      {blockingError(calendar) !== null ? <ApiErrorBanner error={calendar.error} onRetry={() => void calendar.refetch()} /> : null}
      {schedule.isError ? <ApiErrorBanner error={schedule.error} /> : null}
      <Button label={t('ownWeek.applyWeek')} disabled={busy || layout.length === 0} loading={schedule.isPending} onPress={applyWeek} />
      {date === null || dayWorkout === undefined ? null : (
        <Button
          variant="secondary"
          label={dayLabel}
          disabled={busy || locked.has(date)}
          loading={schedule.isPending}
          onPress={applyDay}
        />
      )}
    </Sheet>
  );
}

// Names the days the template lands on, or says why there are none.
function layoutSummary(
  template: ProgramTemplate,
  layout: readonly { readonly date: LocalDate; readonly workoutKey: string }[],
  trainingDays: readonly number[],
  loaded: boolean,
): string {
  if (trainingDays.length === 0) return t('ownWeek.noDays');
  if (!loaded) return '';
  if (layout.length === 0) return t('ownWeek.allLogged');
  return layout
    .map(({ date, workoutKey }) =>
      t('ownWeek.layoutItem', {
        day: weekdayLabel(date),
        title: template.workouts.find((workout) => workout.key === workoutKey)?.title ?? '',
      }),
    )
    .join(' · ');
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  days: { maxHeight: DAYS_MAX_HEIGHT },
  daysContent: { gap: spacing.sm },
});
