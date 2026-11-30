import { ApiError } from '@noexcuse/api-client';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, ErrorBanner, Screen, ScreenHeader, Text, borders, colors, spacing } from '@noexcuse/ui';
import type { Exercise, WorkoutLog } from '@noexcuse/contracts';
import { todayInTimeZone } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { ReportForm } from '../components/ReportForm';
import { RestTimer } from '../components/RestTimer';
import { SetRow } from '../components/SetRow';
import { WorkoutSummary } from '../components/WorkoutSummary';
import { useCompleteWorkout, useWorkoutLog } from '../hooks/useWorkoutLog';

// FR-WORK-103: rest when the plan names none.
const DEFAULT_REST_SEC = 90;

export function WorkoutScreen() {
  const { logId } = useLocalSearchParams<{ logId: string }>();
  const me = useMe(true);
  const log = useWorkoutLog(logId);

  const failed = me.error ?? log.error;
  if (failed !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={failed} onRetry={() => void Promise.all([me.refetch(), log.refetch()])} />
      </Screen>
    );
  }
  if (me.data === undefined || log.data === undefined) return <LoadingView />;

  // A past day is read-only (FR-CAL-108); the server refuses writes to it as well.
  const isToday = log.data.date === todayInTimeZone(me.data.timezone, new Date());
  return <WorkoutBody log={log.data} writable={isToday && log.data.status === 'in_progress'} />;
}

interface WorkoutBodyProps {
  readonly log: WorkoutLog;
  readonly writable: boolean;
}

function WorkoutBody({ log, writable }: WorkoutBodyProps) {
  // Each saved set starts a fresh timer: the counter keys it, so a refetch of the log never restarts it.
  const [rest, setRest] = useState<{ seconds: number; run: number } | null>(null);
  const [reporting, setReporting] = useState(false);
  const [linkLost, setLinkLost] = useState(false);
  const complete = useCompleteWorkout(log.id);
  const editable = writable && !linkLost;

  // NOT_FOUND on a write means the link closed or consent was withdrawn meanwhile (FR-WORK-110).
  const onWriteError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') setLinkLost(true);
  }, []);
  const onSaved = useCallback((exercise: Exercise) => {
    const rest = exercise.restSec ?? DEFAULT_REST_SEC;
    setRest((current) => (rest > 0 ? { seconds: rest, run: (current?.run ?? 0) + 1 } : null));
  }, []);
  const endRest = useCallback(() => setRest(null), []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title={log.workout.title}
          eyebrow={[log.blockTitle, t('workout.planVersion', { version: String(log.planVersion) })].filter(Boolean).join(' · ')}
        />
        {linkLost ? <ErrorBanner message={t('workout.linkUnavailable')} /> : null}
        {log.status === 'completed' ? <WorkoutSummary log={log} /> : null}
        {log.workout.exercises.map((exercise) => (
          <Card key={exercise.key}>
            <Text variant="heading">{exercise.name}</Text>
            {exercise.note === null ? null : (
              <Text variant="caption" tone="muted">
                {exercise.note}
              </Text>
            )}
            {Array.from({ length: exercise.sets }, (_, index) => index + 1).map((setIndex) => (
              <View key={setIndex} style={styles.divided}>
                <SetRow
                  logId={log.id}
                  exercise={exercise}
                  setIndex={setIndex}
                  logged={log.sets.find((set) => set.exerciseKey === exercise.key && set.setIndex === setIndex)}
                  editable={editable}
                  onSaved={onSaved}
                  onLinkLost={onWriteError}
                />
              </View>
            ))}
          </Card>
        ))}
        {editable && rest !== null ? <RestTimer key={rest.run} seconds={rest.seconds} onDone={endRest} /> : null}
        {complete.isError ? <ApiErrorBanner error={complete.error} /> : null}
        {editable && !reporting ? (
          <Button label={t('workout.finish')} disabled={log.sets.length === 0} onPress={() => setReporting(true)} />
        ) : null}
        {editable && reporting ? (
          <ReportForm
            submitting={complete.isPending}
            onSubmit={(report) => complete.mutate(report, { onError: onWriteError })}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xl },
  divided: { borderTopWidth: borders.hairline, borderTopColor: colors.divider, paddingTop: spacing.sm },
});
