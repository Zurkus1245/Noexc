import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, ErrorBanner, Meter, Screen, ScreenHeader, Sheet, Text, spacing } from '@noexcuse/ui';
import type { Exercise, LocalDate, WorkoutLog } from '@noexcuse/contracts';
import { todayInTimeZone } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { ReportForm } from '../components/ReportForm';
import { ExerciseLogCard } from '../components/ExerciseLogCard';
import { ExerciseLogSheet } from '../components/ExerciseLogSheet';
import { UndoBar } from '../components/UndoBar';
import { WorkoutSummary } from '../components/WorkoutSummary';
import { recordOf, recordsRange } from '../../../shared/progress/strength';
import { startValues, type SetValues } from '../lib/set-form';
import { doneExercises, setsOf } from '../lib/workout-progress';
import { useCompleteWorkout, useRecordExercise, useWorkoutLog } from '../hooks/useWorkoutLog';
import { slotKey, type WorkoutView } from '../outbox/workout-view';
import { useOutbox } from '../../../shared/offline/outbox-store';
import { presentFailure } from '../../../shared/api/api-error';
import { useStrengthSeries } from '../hooks/useWorkoutHistory';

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

interface UndoState {
  readonly exercise: Exercise;
  readonly values: readonly SetValues[];
  // Counts every recording, so each one mounts a fresh countdown.
  readonly run: number;
}

type Step = 'exercises' | 'confirmLeft' | 'report';

function WorkoutBody({ view, writable, today }: WorkoutBodyProps) {
  const { log } = view;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [step, setStep] = useState<Step>('exercises');
  const record = useRecordExercise(log.id);
  const undoRecord = useRecordExercise(log.id);
  const complete = useCompleteWorkout(log.id);
  // NOT_FOUND on a fact means the link closed (a coach's workout) or the health consent was withdrawn (FR-WORK-110).
  const linkLost = view.failure === 'NOT_FOUND';
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // The report and the summary take the top of the screen, while the client is at its bottom.
  const toTop = () => scroll.current?.scrollTo({ y: 0 });
  // A record badge is shown only from the server's strength series; while it loads or fails, no badge is shown.
  const strength = useStrengthSeries(recordsRange(today));
  const strengthExercises = strength.data?.exercises ?? [];
  const editable = writable && !linkLost;
  const { exercises } = log.workout;
  const planned = exercises.length;
  const done = doneExercises(log);
  const nextKey = editable ? exercises.find((exercise) => setsOf(log, exercise.key).length === 0)?.key : undefined;
  const progressText = t('workout.progress', { done: String(done), planned: String(planned) });
  const opened = editable ? exercises.find((exercise) => exercise.key === openKey) : undefined;
  const reporting = editable && step === 'report';

  const open = (exercise: Exercise) => {
    record.reset();
    setUndo(null);
    setOpenKey(exercise.key);
  };
  const save = (exercise: Exercise, values: readonly SetValues[]) => {
    const logged = setsOf(log, exercise.key);
    record.mutate(
      { exerciseKey: exercise.key, logged, values },
      {
        onSuccess: () => {
          setOpenKey(null);
          undoRecord.reset();
          setUndo({ exercise, values: logged, run: Date.now() });
        },
      },
    );
  };
  const endUndo = useCallback(() => setUndo(null), []);
  const takeBack = ({ exercise, values }: UndoState) =>
    undoRecord.mutate({ exerciseKey: exercise.key, logged: setsOf(log, exercise.key), values }, { onSuccess: endUndo });

  const report = () => {
    setUndo(null);
    setStep('report');
    toTop();
  };

  return (
    <Screen style={styles.screen}>
      <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.content}>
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
        {log.status === 'completed' ? <WorkoutSummary log={log} /> : null}
        {reporting ? (
          <>
            <ReportForm
              forCoach={log.linkId !== null}
              submitting={complete.isPending}
              onSubmit={(body) => complete.mutate(body, { onSuccess: toTop })}
            />
            {complete.isError ? <ApiErrorBanner error={complete.error} /> : null}
            <Button label={t('workout.backToExercises')} variant="ghost" disabled={complete.isPending} onPress={() => setStep('exercises')} />
          </>
        ) : (
          exercises.map((exercise) => {
            const sets = setsOf(log, exercise.key);
            return (
              <ExerciseLogCard
                key={exercise.key}
                exercise={exercise}
                sets={sets}
                statuses={sets.flatMap((set) => view.setStatus.get(slotKey(set)) ?? [])}
                previous={previousOf(log, exercise)}
                recordKg={recordOf(strengthExercises, exercise.name)?.oneRepMaxKg}
                isNext={exercise.key === nextKey}
                inProgress={log.status === 'in_progress'}
                editable={editable}
                logStopped={view.failure !== null}
                onOpen={() => open(exercise)}
              />
            );
          })
        )}
      </ScrollView>
      {editable && !reporting ? (
        <View style={styles.footer}>
          {undoRecord.isError ? <ApiErrorBanner error={undoRecord.error} /> : null}
          {undo === null ? null : (
            <UndoBar
              key={undo.run}
              name={undo.exercise.name}
              undoing={undoRecord.isPending}
              onUndo={() => takeBack(undo)}
              onExpire={endUndo}
            />
          )}
          <Button
            label={finishLabel(done, planned)}
            variant={done === planned ? 'primary' : 'secondary'}
            disabled={done === 0}
            onPress={() => (done < planned ? setStep('confirmLeft') : report())}
          />
        </View>
      ) : null}
      {opened === undefined ? null : (
        <ExerciseLogSheet
          key={opened.key}
          exercise={opened}
          initial={startValues(opened, setsOf(log, opened.key), previousOf(log, opened))}
          saving={record.isPending}
          error={record.error}
          onSave={(values) => save(opened, values)}
          onClose={() => setOpenKey(null)}
        />
      )}
      <Sheet visible={editable && step === 'confirmLeft'} title={t('workout.leftTitle')} onClose={() => setStep('exercises')}>
        <Text tone="muted">{t('workout.leftBody', { count: String(planned - done) })}</Text>
        <Button label={t('workout.leftFinish')} onPress={report} />
        <Button label={t('workout.leftContinue')} variant="ghost" onPress={() => setStep('exercises')} />
      </Sheet>
    </Screen>
  );
}

const previousOf = (log: WorkoutLog, exercise: Exercise) => log.previous.find((past) => past.exerciseKey === exercise.key);

const finishLabel = (done: number, planned: number): string => {
  if (done === 0) return t('workout.finishEmpty');
  return t('workout.finishAction', { done: String(done), planned: String(planned) });
};

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xl },
  header: { gap: spacing.xs },
  // Bound to the screen height, so a long workout scrolls above the footer instead of pushing it off the screen.
  screen: { flex: 1 },
  scroll: { flex: 1 },
  footer: { gap: spacing.sm },
});
