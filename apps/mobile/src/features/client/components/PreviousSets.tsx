import { Text } from '@noexcuse/ui';
import type { Exercise, PreviousExercise } from '@noexcuse/contracts';
import { nextWeightKg } from '@noexcuse/domain';
import { formatDayMonth } from '../../../shared/format/calendar-format';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';

interface PreviousSetsProps {
  readonly exercise: Exercise;
  readonly previous: PreviousExercise | undefined;
  // The step hint is for a workout still to do; a finished one shows only what came before.
  readonly hint: boolean;
}

// «Last time» under an exercise, and the double-progression hint; neither changes the plan or the logged sets.
export function PreviousSets({ exercise, previous, hint }: PreviousSetsProps) {
  if (previous === undefined) return null;
  const next = hint ? nextWeightKg(exercise, previous.sets) : null;
  const sets = previous.sets
    .map((set) => (set.weightKg === null ? String(set.reps) : t('workout.previousSet', { kg: formatNumber(set.weightKg), reps: String(set.reps) })))
    .join(' · ');
  return (
    <>
      <Text variant="caption" tone="muted">
        {t('workout.previous', { date: formatDayMonth(previous.date), sets })}
      </Text>
      {next === null ? null : (
        <Text variant="caption">
          {t('workout.nextWeight', { kg: formatNumber(next) })}
        </Text>
      )}
    </>
  );
}
