import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Pill, Text, borders, colors, radii, spacing } from '@noexcuse/ui';
import type { Exercise, PreviousExercise, SetLog } from '@noexcuse/contracts';
import { presentFailure } from '../../../shared/api/api-error';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { useDiscardUnsent } from '../hooks/useWorkoutLog';
import { matchesPlan } from '../lib/set-form';
import { planText } from '../../../shared/format/plan-text';
import { setsText } from '../lib/set-text';
import type { SetStatus } from '../outbox/workout-view';
import { PreviousSets } from './PreviousSets';

interface ExerciseLogCardProps {
  readonly exercise: Exercise;
  readonly sets: readonly SetLog[];
  // One per set: saved by the server or waiting in the outbox (ADR 0016).
  readonly statuses: readonly SetStatus[];
  readonly previous: PreviousExercise | undefined;
  readonly recordKg: number | undefined;
  readonly isNext: boolean;
  readonly inProgress: boolean;
  readonly editable: boolean;
  // The whole log is refused (the link ended): every waiting set of the exercise goes with the refused one.
  readonly logStopped: boolean;
  readonly onOpen: () => void;
}

// One exercise of the workout: tap it when it is done, tap again to correct it.
export function ExerciseLogCard({
  exercise,
  sets,
  statuses,
  previous,
  recordKg,
  isNext,
  inProgress,
  editable,
  logStopped,
  onOpen,
}: ExerciseLogCardProps) {
  const discard = useDiscardUnsent();
  const done = sets.length > 0;
  // In a finished workout the plan alone would read as a result.
  const skipped = !done && !inProgress;
  const unsent = statuses.filter((status) => status.state === 'unsent');
  const refused = unsent.filter((status) => status.failure !== null);
  const failure = refused[0]?.failure ?? null;
  // A refused set is decided on first: a correction on top of it would be refused as well.
  const locked = !editable || failure !== null;

  return (
    <Card style={isNext && styles.next}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: locked }}
        disabled={locked}
        onPress={onOpen}
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
      >
        <View style={styles.row}>
          <Text variant="heading" style={styles.name}>
            {exercise.name}
          </Text>
          {done ? (
            <View style={styles.check} accessible accessibilityLabel={t('workout.exerciseDone')}>
              <Icon name="check" size={CHECK_ICON} color={colors.accentContrast} />
            </View>
          ) : null}
          {isNext ? <Pill label={t('workout.next')} tone="accent" /> : null}
        </View>
        <Text variant="heading" tone={skipped ? 'muted' : 'default'}>
          {skipped ? t('workout.exerciseSkipped') : done ? setsText(exercise, sets) : planText(exercise)}
        </Text>
        {skipped || (done && !matchesPlan(exercise, sets)) ? (
          <Text variant="caption" tone="muted">
            {t('workout.plan', { plan: planText(exercise) })}
          </Text>
        ) : null}
        {recordKg === undefined ? null : (
          <Text variant="caption" tone="muted">
            {t('records.badge', { kg: formatNumber(recordKg) })}
          </Text>
        )}
        {exercise.note === null ? null : (
          <Text variant="caption" tone="muted">
            {exercise.note}
          </Text>
        )}
        <PreviousSets exercise={exercise} previous={previous} hint={inProgress && !done} />
        {unsent.length > 0 && failure === null ? (
          <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
            {t('workout.notSent')}
          </Text>
        ) : null}
      </Pressable>
      {failure === null ? null : (
        <>
          <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {failure === 'VERSION_CONFLICT' ? t('workout.loggedElsewhere') : `${t('workout.notSaved')}: ${t(presentFailure(failure))}`}
          </Text>
          <Button
            label={t('workout.discard')}
            variant="danger"
            loading={discard.isPending}
            onPress={() => discard.mutate((logStopped ? unsent : refused).map((status) => status.seq))}
          />
        </>
      )}
    </Card>
  );
}

const CHECK_SIZE = 28;
const CHECK_ICON = 16;

const styles = StyleSheet.create({
  next: { borderWidth: borders.hairline, borderColor: colors.accent },
  content: { gap: spacing.xs },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  name: { flexShrink: 1 },
  check: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: radii.full,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
