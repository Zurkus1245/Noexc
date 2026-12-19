import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, ErrorBanner, Meter, Screen, ScreenHeader, Text, borders, colors, spacing } from '@noexcuse/ui';
import type { Exercise, LocalDate } from '@noexcuse/contracts';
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
import { useCompleteWorkout, useWorkoutLog } from '../hooks/useWorkoutLog';
import { slotKey, type WorkoutView } from '../outbox/workout-view';
import { useOutbox } from '../../../shared/offline/outbox-store';
import { presentFailure } from '../../../shared/api/api-error';
import { useStrengthSeries } from '../hooks/useWorkoutHistory';

interface RestState {
  readonly seconds: number;
  // Counts every started rest, so each one mounts a fresh timer and a refetch of the log never restarts it.
  readonly run: number;
}

export function WorkoutScreen() {
  const { logId } = useLocalSearchParams<{ logId: string }>();
  const me = useMe(true);
  const { query, view } = useWorkoutLog(logId);
  // Started on another device as well: the facts recorded here went into that log (ADR 0016 §5).
  const movedTo = useOutbox((state) => state.movedLogs[logId]);
  if (movedTo !== undefined) return <Redirect href={`/workout/${movedTo}`} />;

  const failed = blockingError(me) ?? (view === null ? blockingError(query) : null);
  if (failed !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={failed} onRetry={() => void Promise.all([me.refetch(), query.refetch()])} />
      </Screen>
    );
  }
  if (me.data === undefined || view === null) return <LoadingView />;

  // A past day is read-only (FR-CAL-108); the server refuses writes to it as well.
  const today = todayInTimeZone(me.data.timezone, new Date());
  const isToday = view.log.date === today;
  return <WorkoutBody view={view} writable={isToday && view.log.status === 'in_progress'} today={today} />;
}

interface WorkoutBodyProps {
  readonly view: WorkoutView;
  readonly writable: boolean;
  readonly today: LocalDate;
}

function WorkoutBody({ view, writable, today }: WorkoutBodyProps) {
  const { log } = view;
  const [rest, setRest] = useState<RestState | null>(null);
  const [reporting, setReporting] = useState(false);
  const complete = useCompleteWorkout(log.id);
  // NOT_FOUND on a fact means the link closed (a coach's workout) or the health consent was withdrawn (FR-WORK-110).
  const linkLost = view.failure === 'NOT_FOUND';
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // The summary appears at the top while the client is at the report, below the last exercise.
  const showSummary = () => scroll.current?.scrollTo({ y: 0 });
  // A record badge is shown only from the server's strength series; while it loads or fails, no badge is shown.
  const strength = useStrengthSeries(recordsRange(today));
  const strengthExercises = strength.data?.exercises ?? [];
  const editable = writable && !linkLost;
  const { done, planned } = workoutProgress(log);
  const progressText = t('workout.progress', { done: String(done), planned: String(planned) });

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
        {view.failure !== null && !linkLost ? <ErrorBanner message={`${t('workout.notSaved')}: ${t(presentFailure(view.failure))}`} /> : null}
        {view.unsentCount > 0 && view.failure === null ? (
          <Text tone="muted" accessibilityLiveRegion="polite">
            {t('workout.unsentFacts', { count: String(view.unsentCount) })}
          </Text>
        ) : null}
        {view.completionUnsent ? <Text tone="muted">{t('workout.completedUnsent')}</Text> : null}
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
                    status={view.setStatus.get(slotKey({ exerciseKey: exercise.key, setIndex }))}
                    startWeightKg={suggestedWeight(exercise, setIndex, log.sets)}
                    editable={editable}
                    onSaved={onSaved}
                  />
                </View>
              ))}
            </Card>
          );
        })}
        {complete.isError ? <ApiErrorBanner error={complete.error} /> : null}
        {editable && !reporting ? (
          <Button label={finishLabel(done, planned)} disabled={done === 0} onPress={() => setReporting(true)} />
        ) : null}
        {editable && reporting ? (
          <ReportForm
            forCoach={log.linkId !== null}
            submitting={complete.isPending}
            onSubmit={(report) => complete.mutate(report, { onSuccess: showSummary })}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const finishLabel = (done: number, planned: number): string => {
  if (done === 0) return t('workout.finishEmpty');
  return t('workout.finishAction', { done: String(done), planned: String(planned) });
};

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xl },
  header: { gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  divided: { borderTopWidth: borders.hairline, borderTopColor: colors.divider, paddingTop: spacing.sm },
});
