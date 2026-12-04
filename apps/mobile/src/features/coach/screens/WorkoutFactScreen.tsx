import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Card, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import type { Exercise, SetLog, WorkoutLog } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { coachWorkoutLogQuery } from '../api/coach-api';
import { formatSet, setFacts } from '../lib/workout-fact';

// Plan vs fact of one workout, on the plan version it was done on (coach FR-WORK-001/002).
export function WorkoutFactScreen() {
  const { clientId, logId } = useLocalSearchParams<{ clientId: string; logId: string }>();
  const api = useApi();
  const log = useQuery(coachWorkoutLogQuery(api, clientId, logId));

  if (blockingError(log) !== null) {
    return (
      <Screen>
        <ApiErrorBanner error={log.error} onRetry={() => void log.refetch()} />
      </Screen>
    );
  }
  if (log.data === undefined) return <LoadingView />;
  return <Fact log={log.data} />;
}

function Fact({ log }: { readonly log: WorkoutLog }) {
  return (
    <Screen scroll>
      <ScreenHeader title={log.workout.title} eyebrow={`${t('coachFact.title')} · ${log.date}`} />
      {log.planChangedSince ? (
        <Text tone="muted">{t('coachFact.planChanged', { version: String(log.planVersion) })}</Text>
      ) : null}
      <ReportCard log={log} />
      {log.workout.exercises.map((exercise) => (
        <ExerciseFact key={exercise.key} exercise={exercise} sets={log.sets} />
      ))}
    </Screen>
  );
}

function ReportCard({ log }: { readonly log: WorkoutLog }) {
  if (log.report === null) {
    return (
      <Card variant="outline">
        <Text tone="muted">{t('coachFact.inProgress')}</Text>
      </Card>
    );
  }
  const { rpe, wellbeing, comment } = log.report;
  return (
    <Card variant="outline">
      <Text variant="heading">{t('workout.reportTitle')}</Text>
      {rpe === null ? null : <Text>{t('coachFact.rpe', { value: String(rpe) })}</Text>}
      {wellbeing === null ? null : <Text>{t(`wellbeing.${wellbeing}`)}</Text>}
      {comment === null ? null : <Text>{comment}</Text>}
    </Card>
  );
}

function ExerciseFact({ exercise, sets }: { readonly exercise: Exercise; readonly sets: readonly SetLog[] }) {
  return (
    <Card>
      <Text variant="heading">{exercise.name}</Text>
      {setFacts(exercise, sets).map((fact) => (
        <Text key={fact.setIndex} style={styles.line}>
          {fact.planned
            ? t('coachFact.set', {
                index: String(fact.setIndex),
                plan: formatSet(exercise.repsMax, exercise.weightKg),
                fact: fact.logged === undefined ? t('coachFact.notLogged') : formatSet(fact.logged.reps, fact.logged.weightKg),
              })
            : t('coachFact.extraSet', {
                index: String(fact.setIndex),
                fact: fact.logged === undefined ? '' : formatSet(fact.logged.reps, fact.logged.weightKg),
              })}
          {fact.deltaKg === null || fact.deltaKg === 0 ? '' : ` · ${t('coachFact.delta', { value: signed(fact.deltaKg) })}`}
        </Text>
      ))}
    </Card>
  );
}

const signed = (value: number): string => (value > 0 ? `+${value}` : String(value));

const styles = StyleSheet.create({
  line: { paddingTop: spacing.xs },
});
