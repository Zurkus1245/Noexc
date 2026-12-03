import { StyleSheet, View } from 'react-native';
import { Chip, LineChart, Text, spacing } from '@noexcuse/ui';
import { localDateToUtcMs, utcMsToLocalDate, type LocalDate, type StrengthExercise } from '@noexcuse/contracts';
import { formatNumber } from '../../../shared/format/number';
import { formatDayMonth } from '../../../shared/format/calendar-format';
import { currentLocale, t } from '../../../shared/i18n';
import { PeriodControl } from './PeriodControl';
import { periodStart, type Period } from '../lib/periods';
import { MIN_STRENGTH_SESSIONS, isStable, pointsFrom, strengthChips, strengthDelta } from '../lib/strength';

interface StrengthPanelProps {
  readonly exercises: readonly StrengthExercise[];
  readonly today: LocalDate;
  readonly period: Period;
  readonly onPeriod: (period: Period) => void;
  // The chosen exercise; null means the chip with the most sessions.
  readonly selectedName: string | null;
  readonly onSelect: (name: string) => void;
}

// Estimated 1RM per session for the chosen exercise (prototype c-progress strength panel).
export function StrengthPanel({ exercises, today, period, onPeriod, selectedName, onSelect }: StrengthPanelProps) {
  const top = strengthChips(exercises);
  // A record outside the top chips opens here too, so the chosen exercise always gets a chip.
  const active = exercises.find((exercise) => exercise.name === selectedName) ?? top[0];
  if (active === undefined) return <Text tone="muted">{t('records.strengthEmpty')}</Text>;

  const chips = top.includes(active) ? top : [...top, active];
  const points = pointsFrom(active.points, periodStart(today, period));
  const enough = points.length >= MIN_STRENGTH_SESSIONS;
  const delta = strengthDelta(points);
  const header = !enough ? '—' : isStable(delta) ? t('records.stable') : t('records.delta', { value: formatSigned(delta) });

  return (
    <View style={styles.root}>
      <Text variant="title">{header}</Text>
      {enough ? (
        <LineChart
          points={points.map((point) => ({ t: localDateToUtcMs(point.date), value: point.oneRepMaxKg }))}
          caption={t('records.strengthCaption', { name: active.name.toLocaleUpperCase(currentLocale()) })}
          formatValue={(value) => formatNumber(value)}
          formatDate={(ms) => formatDayMonth(utcMsToLocalDate(ms))}
          accessibilityLabel={t('records.strengthLabel')}
        />
      ) : (
        <Text tone="muted">{t('records.needTwoSessions')}</Text>
      )}
      <View style={styles.chips}>
        {chips.map((exercise) => (
          <Chip key={exercise.name} label={exercise.name} selected={exercise.name === active.name} onPress={() => onSelect(exercise.name)} />
        ))}
      </View>
      <PeriodControl value={period} onChange={onPeriod} />
    </View>
  );
}

const formatSigned = (value: number): string => `${value > 0 ? '+' : ''}${formatNumber(value)}`;

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
