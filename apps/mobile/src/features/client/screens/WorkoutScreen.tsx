import { ApiError } from '@noexcuse/api-client';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, ErrorBanner, Meter, Screen, ScreenHeader, Text, borders, colors, spacing } from '@noexcuse/ui';
import type { Exercise, LocalDate, WorkoutLog } from '@noexcuse/contracts';
import { todayInTimeZone } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { ReportForm } from '../components/ReportForm';
import { RestTimer } from '../components/RestTimer';
import { SetRow, SetRowHeader } from '../components/SetRow';
import { WorkoutSummary } from '../components/WorkoutSummary';
import { recordOf, recordsRange } from '../../../shared/progress/strength';
import { PreviousSets } from '../components/PreviousSets';
import { suggestedWeight } from '../lib/set-form';
import { hasUnsavedSets, workoutProgress } from '../lib/workout-progress';
import { useCompleteWorkout, useUnsentSets, useWorkoutLog } from '../hooks/useWorkoutLog';
import { useStrengthSeries } from '../hooks/useWorkoutHistory';

interface RestState {
  readonly seconds: number;
  // Counts every started rest, so each one mounts a fresh timer and a refetch of the log never restarts it.
  readonly run: number;
}

export function WorkoutScreen() {
  const { logId } = useLocalSearchParams<{ logId: string }>();
  const me = useMe(true);
  const log = useWorkoutLog(logId);

  const failed = blockingError(me) ?? blockingError(log);
  if (failed !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={failed} onRetry={() => void Promise.all([me.refetch(), log.refetch()])} />
      </Screen>
    );
  }
  if (me.data === undefined || log.data === undefined) return <LoadingView />;

  // A past day is read-only (FR-CAL-108); the server refuses writes to it as well.
  const today = todayInTimeZone(me.data.timezone, new Date());
  const isToday = log.data.date === today;
  return <WorkoutBody log={log.data} writable={isToday && log.data.status === 'in_progress'} today={today} />;
}

interface WorkoutBodyProps {
  readonly log: WorkoutLog;
  readonly writable: boolean;
  readonly today: LocalDate;
}

function WorkoutBody({ log, writable, today }: WorkoutBodyProps) {
  const [rest, setRest] = useState<RestState | null>(null);
  const [reporting, setReporting] = useState(false);
  const [linkLost, setLinkLost] = useState(false);
  const complete = useCompleteWorkout(log.id);
  const unsent = useUnsentSets(log);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // The summary appears at the top while the client is at the report, below the last exercise.
  const showSummary = () => scroll.current?.scrollTo({ y: 0 });
  // A record badge is shown only from the server's strength series; while it loads or fails, no badge is shown.
  const strength = useStrengthSeries(recordsRange(today));
  const strengthExercises = strength.data?.exercises ?? [];
  const editable = writable && !linkLost;
  const { done, planned } = workoutProgress(log);
  const progressText = t('workout.progress', { done: String(done), planned: String(planned) });

  // NOT_FOUND on a write means the link closed (a coach's workout) or the health consent was withdrawn meanwhile (FR-WORK-110).
  const onWriteError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') setLinkLost(true);
  }, []);

  // The rest starts only when the exercise still has a set to do and names a rest; no rest means no timer.
  const onSaved = useCallback(
    (exercise: Exercise, setIndex: number) => {
      if (!exercise.restSec || !hasUnsavedSets(log, exercise, setIndex)) return;
      const seconds = exercise.restSec;
      setRest((current) => ({ seconds, run: (current?.run ?? 0) + 1 }));
    },
    [log],
  );
  const endRest = useCallback(() => setRest(null), []);

  return (
    <Screen>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ScreenHeader
            title={log.workout.title}
            // Versions tell the client which plan of the coach this was; an own plan has no one to ask about it.
            eyebrow={[log.blockTitle, log.linkId === null ? null : t('workout.planVersion', { version: String(log.planVersion) })]
              .filter(Boolean)
              .join(' · ')}
          />
          <Text variant="caption" tone="muted">
            {progressText}
          </Text>
          <Meter value={done / planned} accessibilityLabel={progressText} />
        </View>
        {log.planChangedSince && log.linkId !== null && log.status === 'in_progress' ? (
          <Text tone="muted">{t('workout.planUpdated', { version: String(log.planVersion) })}</Text>
        ) : null}
        {linkLost ? <ErrorBanner message={t(log.linkId === null ? 'workout.ownUnavailable' : 'workout.linkUnavailable')} /> : null}
        {editable && rest !== null ? <RestTimer key={rest.run} seconds={rest.seconds} onDone={endRest} /> : null}
        {log.status === 'completed' ? <WorkoutSummary log={log} /> : null}
        {log.workout.exercises.map((exercise) => {
          const record = recordOf(strengthExercises, exercise.name);
          return (
            <Card key={exercise.key}>
              <View style={styles.nameRow}>
                <Text variant="heading">{exercise.name}</Text>
                {record === undefined ? null : (
                  <Text variant="caption" tone="muted">
                    {t('records.badge', { kg: formatNumber(record.oneRepMaxKg) })}
                  </Text>
                )}
              </View>
              {exercise.note === null ? null : (
                <Text variant="caption" tone="muted">
                  {exercise.note}
                </Text>
              )}
              <PreviousSets
                exercise={exercise}
                previous={log.previous.find((past) => past.exerciseKey === exercise.key)}
                hint={log.status === 'in_progress'}
              />
              <SetRowHeader />
              {Array.from({ length: exercise.sets }, (_, index) => index + 1).map((setIndex) => (
                <View key={setIndex} style={styles.divided}>
                  <SetRow
                    logId={log.id}
                    exercise={exercise}
                    setIndex={setIndex}
                    logged={log.sets.find((set) => set.exerciseKey === exercise.key && set.setIndex === setIndex)}
                    startWeightKg={suggestedWeight(exercise, setIndex, log.sets)}
                    editable={editable}
                    onSaved={onSaved}
                    onLinkLost={onWriteError}
                  />
                </View>
              ))}
            </Card>
          );
        })}
        {complete.isError ? <ApiErrorBanner error={complete.error} /> : null}
        {editable && unsent.failed > 0 ? <ErrorBanner message={t('workout.unsent', { count: String(unsent.failed) })} /> : null}
        {editable && !reporting ? (
          <Button
            label={finishLabel(done, planned, unsent.failed)}
            disabled={done === 0 || unsent.sending}
            onPress={() => setReporting(true)}
          />
        ) : null}
        {editable && reporting ? (
          <ReportForm
            forCoach={log.linkId !== null}
            submitting={complete.isPending || unsent.sending}
            onSubmit={(report) => complete.mutate(report, { onSuccess: showSummary, onError: onWriteError })}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const finishLabel = (done: number, planned: number, failed: number): string => {
  if (done === 0) return t('workout.finishEmpty');
  if (failed > 0) return t('workout.finishWithoutUnsent');
  return t('workout.finishAction', { done: String(done), planned: String(planned) });
};

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xl },
  header: { gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  divided: { borderTopWidth: borders.hairline, borderTopColor: colors.divider, paddingTop: spacing.sm },
});
