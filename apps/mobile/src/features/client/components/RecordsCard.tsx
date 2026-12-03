import { Card, ListRow, Text } from '@noexcuse/ui';
import type { StrengthExercise } from '@noexcuse/contracts';
import { formatDayMonth } from '../../../shared/format/calendar-format';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';

interface RecordsCardProps {
  readonly exercises: readonly StrengthExercise[];
  // Opens the exercise's strength chart.
  readonly onSelect: (name: string) => void;
}

// The best set of every exercise in the last year (prototype c-progress «Рекорды»).
export function RecordsCard({ exercises, onSelect }: RecordsCardProps) {
  return (
    <Card>
      <Text variant="heading">{t('records.recordsTitle')}</Text>
      {exercises.length === 0 ? <Text tone="muted">{t('records.recordsEmpty')}</Text> : null}
      {exercises.map((exercise, index) => (
        <ListRow
          key={exercise.name}
          title={exercise.name}
          subtitle={t('records.bestLine', {
            date: formatDayMonth(exercise.best.date),
            kg: formatNumber(exercise.best.weightKg),
            reps: String(exercise.best.reps),
          })}
          trailing={<Text variant="caption">{t('workout.kg', { value: formatNumber(exercise.best.oneRepMaxKg) })}</Text>}
          divided={index > 0}
          onPress={() => onSelect(exercise.name)}
        />
      ))}
    </Card>
  );
}
