import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Button, Card, Screen, ScreenHeader, Sheet, Text, TextField } from '@noexcuse/ui';
import { LocalDateSchema, PLAN_LIMITS, ScheduleWorkoutsRequestSchema, type CalendarEntry, type LocalDate, type Workout } from '@noexcuse/contracts';
import { isoWeekday, startOfWeek } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { weekDays, weekEnd } from '../../../shared/week';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { useSurveySchedule } from '../../survey/hooks/useSurvey';
import { BuilderExerciseCard } from '../components/BuilderExerciseCard';
import { ExerciseLibrarySheet } from '../components/ExerciseLibrarySheet';
import { LinksPending } from '../components/LinksPending';
import { useHasCoach } from '../hooks/useHasCoach';
import { useMyCalendar } from '../hooks/useClientActions';
import { useScheduleWorkouts } from '../hooks/useOwnSchedule';
import {
  addExercise,
  builderFingerprint,
  formMinutes,
  initialForm,
  isFormChanged,
  keysFor,
  loggedOwnDates,
  moveExercise,
  newExercise,
  ownWorkout,
  removeExercise,
  scheduleDates,
  scheduleRequest,
  setTitle,
  stepExercise,
  typeExercise,
  type BuilderForm,
  type BuilderKeys,
  type ExerciseField,
} from '../lib/builder-form';
import { capitalize } from '../lib/week-strip';
import { dayAccusative, weekdayName } from '../lib/own-week';

// Route /workout-builder?date=YYYY-MM-DD. With a coach linked the coach leads the plan, so the builder stays closed.
export function WorkoutBuilderScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const parsed = LocalDateSchema.safeParse(params.date);
  if (!parsed.success) {
    return (
      <Screen>
        <Text variant="body">{t('builder.invalidDate')}</Text>
      </Screen>
    );
  }
  const date = parsed.data;
  return <MyTodayGate>{(today) => <BuilderGate date={date} today={today} />}</MyTodayGate>;
}

function BuilderGate({ date, today }: { readonly date: LocalDate; readonly today: LocalDate }) {
  const hasCoach = useHasCoach();
  if (hasCoach === undefined) {
    return (
      <Screen>
        <LinksPending />
      </Screen>
    );
  }
  if (hasCoach) {
    return (
      <Screen>
        <Text variant="body">{t('builder.coachLed')}</Text>
      </Screen>
    );
  }
  return <BuilderLoader date={date} today={today} />;
}

// The day's own workout prefills the form; the week tells which days an "every day" save may take.
function BuilderLoader({ date, today }: { readonly date: LocalDate; readonly today: LocalDate }) {
  const weekStart = startOfWeek(date);
  const day = useMyCalendar({ from: date, to: date });
  const week = useMyCalendar({ from: weekStart, to: weekEnd(weekStart) });
  const survey = useSurveySchedule(true);
  const failed = blockingError(day) ?? blockingError(week) ?? blockingError(survey);
  if (failed !== null) {
    const retry = () => {
      void day.refetch();
      void week.refetch();
      void survey.refetch();
    };
    return (
      <Screen>
        <ApiErrorBanner error={failed} onRetry={retry} />
      </Screen>
    );
  }
  if (day.data === undefined || week.data === undefined || survey.data === undefined) return <LoadingView />;
  return (
    <BuilderForm
      date={date}
      today={today}
      workout={ownWorkout(day.data.items)}
      weekEntries={week.data.items}
      trainingDays={survey.data?.trainingDays ?? []}
    />
  );
}

interface BuilderFormProps {
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly workout: Workout | null;
  readonly weekEntries: readonly CalendarEntry[];
  readonly trainingDays: readonly number[];
}

function BuilderForm({ date, today, workout, weekEntries, trainingDays }: BuilderFormProps) {
  const router = useRouter();
  const save = useScheduleWorkouts();
  const [initial] = useState(() => initialForm(workout, t('builder.defaultTitle'), randomUUID));
  const [form, setForm] = useState<BuilderForm>(initial);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [nameError, setNameError] = useState(false);
  const keys = useRef<BuilderKeys | null>(null);
  const dirty = isFormChanged(initial, form);
  // Unsaved changes hold the screen: the back gesture and the header back ask first.
  const allowLeave = usePreventRemove(dirty, () => setLeaveOpen(true));

  const leave = () => {
    allowLeave();
    setLeaveOpen(false);
    router.back();
  };

  const onSave = (allWeek: boolean) => {
    const dates = scheduleDates({
      date,
      today,
      weekDates: weekDays(startOfWeek(date)),
      trainingDays,
      loggedDates: loggedOwnDates(weekEntries),
      isoWeekdayOf: isoWeekday,
      allWeek,
    });
    keys.current = keysFor(keys.current, builderFingerprint(form, dates), { exercises: form.exercises.length, days: dates.length }, randomUUID);
    const parsed = ScheduleWorkoutsRequestSchema.safeParse(
      scheduleRequest({ blockTitle: t('builder.blockTitle'), form, dates, keys: keys.current }),
    );
    if (!parsed.success) {
      setNameError(parsed.error.issues.some((issue) => issue.path.includes('title')));
      return;
    }
    save.mutate(parsed.data, {
      onSuccess: () => {
        allowLeave();
        router.replace('/(client)/(tabs)/today');
      },
    });
  };

  const count = form.exercises.length;
  const canSave = count > 0 && !save.isPending;
  const summary = t(count === 0 ? 'builder.summary' : 'builder.summaryTime', {
    day: capitalize(weekdayName(date)),
    count: String(count),
    minutes: String(formMinutes(form)),
  });

  return (
    <Screen scroll>
      <ScreenHeader title={t('builder.title')} />
      <Text variant="caption" tone="muted">
        {summary}
      </Text>
      <TextField
        label={t('builder.nameLabel')}
        value={form.title}
        maxLength={PLAN_LIMITS.titleMax}
        error={nameError ? t('builder.nameError') : undefined}
        onChangeText={(title) => {
          setNameError(false);
          setForm((current) => setTitle(current, title));
        }}
      />
      {count === 0 ? (
        <Card>
          <Text variant="label">{t('builder.emptyTitle')}</Text>
          <Text tone="muted">{t('builder.emptyHint')}</Text>
        </Card>
      ) : (
        form.exercises.map((exercise, index) => (
          <BuilderExerciseCard
            key={exercise.rowId}
            exercise={exercise}
            index={index}
            count={count}
            onMove={(direction) => setForm((current) => moveExercise(current, index, direction))}
            onRemove={() => setForm((current) => removeExercise(current, index))}
            onStep={(field: ExerciseField, direction) => setForm((current) => stepExercise(current, index, field, direction))}
            onType={(field: ExerciseField, text) => setForm((current) => typeExercise(current, index, field, text))}
          />
        ))
      )}
      <Button
        label={t('builder.addExercise')}
        variant="secondary"
        disabled={count >= PLAN_LIMITS.exercisesPerWorkoutMax}
        onPress={() => setLibraryOpen(true)}
      />
      {libraryOpen ? (
        <ExerciseLibrarySheet
          takenNames={new Set(form.exercises.map((exercise) => exercise.name))}
          onAdd={(name) => {
            setForm((current) => addExercise(current, newExercise(randomUUID(), name)));
            setLibraryOpen(false);
          }}
          onClose={() => setLibraryOpen(false)}
        />
      ) : null}
      <Button
        label={t('builder.saveDay', { day: dayAccusative(date) })}
        disabled={!canSave}
        loading={save.isPending}
        onPress={() => onSave(false)}
      />
      {trainingDays.length > 1 ? (
        <Button label={t('builder.saveAllDays')} variant="ghost" disabled={!canSave} onPress={() => onSave(true)} />
      ) : null}
      {save.isError ? <ApiErrorBanner error={save.error} /> : null}
      {leaveOpen ? (
        <Sheet visible title={t('builder.leave.title')} onClose={() => setLeaveOpen(false)}>
          <Text variant="body" tone="muted">
            {t('builder.leave.body')}
          </Text>
          <Button label={t('builder.leave.confirm')} onPress={leave} />
          <Button label={t('builder.leave.stay')} variant="ghost" onPress={() => setLeaveOpen(false)} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
