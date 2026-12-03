import { StyleSheet, View } from 'react-native';
import { Card, Kpi, Text, spacing } from '@noexcuse/ui';
import type { WorkoutLog } from '@noexcuse/contracts';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';

const MS_PER_MINUTE = 60_000;

interface WorkoutSummaryProps {
  readonly log: WorkoutLog;
}

// Shown only for a completed log, i.e. after the server confirmed the completion: sets, volume and records are the server's.
export function WorkoutSummary({ log }: WorkoutSummaryProps) {
  const minutes = log.completedAt === null ? null : Math.round((Date.parse(log.completedAt) - Date.parse(log.startedAt)) / MS_PER_MINUTE);
  const records = log.records.flatMap((record) => {
    const exercise = log.workout.exercises.find((candidate) => candidate.key === record.exerciseKey);
    return exercise === undefined ? [] : [t('records.recordLine', { name: exercise.name, kg: formatNumber(record.oneRepMaxKg) })];
  });
  return (
    <View style={styles.root}>
      <Text variant="title" accessibilityRole="header">
        {t('workout.closedTitle')}
      </Text>
      <View style={styles.kpis}>
        <Kpi label={t('workout.kpiSets')} value={String(log.summary.totalSets)} />
        <Kpi label={t('workout.kpiVolume')} value={formatNumber(log.summary.volumeKg)} />
        <Kpi label={t('workout.kpiMinutes')} value={minutes === null ? '—' : String(minutes)} />
      </View>
      {records.length === 0 ? null : (
        <Card>
          <Text variant="heading">{t('records.newRecord')}</Text>
          {records.map((line) => (
            <Text key={line} tone="muted">
              {line}
            </Text>
          ))}
        </Card>
      )}
      {log.report?.rpe == null ? null : <Text tone="muted">{t('coachFact.rpe', { value: String(log.report.rpe) })}</Text>}
      {log.report?.wellbeing == null ? null : <Text tone="muted">{t(`wellbeing.${log.report.wellbeing}`)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  kpis: { flexDirection: 'row', gap: spacing.sm },
});
