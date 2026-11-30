import { Card, Text } from '@noexcuse/ui';
import type { WorkoutLog } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';

interface WorkoutSummaryProps {
  readonly log: WorkoutLog;
}

// Shown only for a completed log, i.e. after the server confirmed the completion: the totals are the server's.
export function WorkoutSummary({ log }: WorkoutSummaryProps) {
  return (
    <Card variant="outline">
      <Text variant="heading">{t('workout.savedTitle')}</Text>
      <Text>
        {t('workout.summary', {
          sets: String(log.summary.totalSets),
          planned: String(log.summary.plannedSets),
          volume: String(log.summary.volumeKg),
        })}
      </Text>
      {log.report?.rpe == null ? null : <Text tone="muted">{t('coachFact.rpe', { value: String(log.report.rpe) })}</Text>}
      {log.report?.wellbeing == null ? null : <Text tone="muted">{t(`wellbeing.${log.report.wellbeing}`)}</Text>}
    </Card>
  );
}
