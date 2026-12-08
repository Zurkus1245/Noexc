import { PLAN_LIMITS, type CalendarEntry, type LocalDate, type Workout } from '@noexcuse/contracts';
import { isTimedExercise, workoutMinutes } from '@noexcuse/domain';
import { EXERCISE_STEPS, stepValue, type StepRule } from '../../../shared/forms/exercise-steps';
import { isBlank, parseDecimal } from '../../../shared/forms/number-input';

// Mockup «Новое упражнение»: 3 подхода по 10 повторов, отдых 90 с, вес не задан.
export const NEW_EXERCISE_VALUES = { sets: 3, reps: 10, weightKg: null, restSec: 90 } as const;
// Timed exercises move reps by 5 seconds.
export const TIMED_REPS_STEP = 5;

export type ExerciseField = 'sets' | 'reps' | 'weightKg' | 'restSec';

// rowId only identifies a row in the list; contract keys are created on save (see keysFor).
export interface BuilderExercise {
  readonly rowId: string;
  readonly name: string;
  readonly sets: number;
  readonly reps: number;
  readonly weightKg: number | null;
  readonly restSec: number | null;
}

export interface BuilderForm {
  readonly title: string;
  readonly exercises: readonly BuilderExercise[];
}

export interface BuilderKeys {
  readonly fingerprint: string;
  readonly workoutKey: string;
  readonly exerciseKeys: readonly string[];
  readonly entryIds: readonly string[];
}

const STEP_KEY = { sets: 'sets', reps: 'repsMin', weightKg: 'weightKg', restSec: 'restSec' } as const;

// The own workout of the day, if any: entries of the client's own plan carry no coach.
export const ownWorkout = (entries: readonly CalendarEntry[]): Workout | null =>
  entries.find((entry) => entry.linkId === null && entry.workout !== null)?.workout ?? null;

// Days already logged in the own plan keep their workout: a "every day" save leaves them alone.
export const loggedOwnDates = (entries: readonly CalendarEntry[]): ReadonlySet<LocalDate> =>
  new Set(entries.filter((entry) => entry.linkId === null && entry.log !== null).map((entry) => entry.date));

// Prefilled from the day's own workout, otherwise an empty workout under the default title.
export function initialForm(workout: Workout | null, defaultTitle: string, newRowId: () => string): BuilderForm {
  if (workout === null) return { title: defaultTitle, exercises: [] };
  return {
    title: workout.title,
    exercises: workout.exercises.map((exercise) => ({
      rowId: newRowId(),
      name: exercise.name,
      sets: exercise.sets,
      reps: exercise.repsMin,
      weightKg: exercise.weightKg,
      restSec: exercise.restSec,
    })),
  };
}

export const newExercise = (rowId: string, name: string): BuilderExercise => ({ rowId, name, ...NEW_EXERCISE_VALUES });

export const setTitle = (form: BuilderForm, title: string): BuilderForm => ({ ...form, title });

export const addExercise = (form: BuilderForm, exercise: BuilderExercise): BuilderForm => ({
  ...form,
  exercises: [...form.exercises, exercise],
});

export const removeExercise = (form: BuilderForm, index: number): BuilderForm => ({
  ...form,
  exercises: form.exercises.filter((_, position) => position !== index),
});

export function moveExercise(form: BuilderForm, index: number, direction: 1 | -1): BuilderForm {
  const target = index + direction;
  const exercises = [...form.exercises];
  const current = exercises[index];
  const other = exercises[target];
  if (current === undefined || other === undefined) return form;
  exercises[index] = other;
  exercises[target] = current;
  return { ...form, exercises };
}

export const exerciseStepRule = (exercise: BuilderExercise, field: ExerciseField): StepRule => {
  if (field === 'reps' && isTimedExercise(exercise.name)) return { ...EXERCISE_STEPS.repsMin, step: TIMED_REPS_STEP };
  return EXERCISE_STEPS[STEP_KEY[field]];
};

export function stepExercise(form: BuilderForm, index: number, field: ExerciseField, direction: 1 | -1): BuilderForm {
  return {
    ...form,
    exercises: form.exercises.map((exercise, position) => {
      if (position !== index) return exercise;
      const value = stepValue(stepCurrent(exercise, field), direction, exerciseStepRule(exercise, field));
      return field === 'reps' ? { ...exercise, reps: value ?? exercise.reps } : { ...exercise, [field]: value };
    }),
  };
}

// A value typed on the number pad. It is taken only when the contract would accept it: inside the field's limits, whole
// for counts, on the 0.25 kg grid for weight; a blank empties weight or rest. Anything else leaves the form as it was.
export function typeExercise(form: BuilderForm, index: number, field: ExerciseField, text: string): BuilderForm {
  const exercise = form.exercises[index];
  if (exercise === undefined) return form;
  const value = typedValue(exercise, field, text);
  if (value === undefined) return form;
  return { ...form, exercises: form.exercises.map((current, position) => (position === index ? { ...current, [field]: value } : current)) };
}

function typedValue(exercise: BuilderExercise, field: ExerciseField, text: string): number | null | undefined {
  const optional = field === 'weightKg' || field === 'restSec';
  if (isBlank(text)) return optional ? null : undefined;
  const value = parseDecimal(text);
  const rule = exerciseStepRule(exercise, field);
  const grid = field === 'weightKg' ? PLAN_LIMITS.weightKgStep : 1;
  const onGrid = Number.isInteger(Math.round(value / grid * 1e6) / 1e6);
  return Number.isFinite(value) && value >= rule.min && value <= rule.max && onGrid ? value : undefined;
}

const stepCurrent = (exercise: BuilderExercise, field: ExerciseField): number | null =>
  field === 'reps' ? exercise.reps : exercise[field];

// Only the content matters for "unsaved changes": row ids are list plumbing.
export const isFormChanged = (before: BuilderForm, after: BuilderForm): boolean => contentOf(before) !== contentOf(after);

const contentOf = (form: BuilderForm): string =>
  JSON.stringify({
    title: form.title,
    exercises: form.exercises.map(({ name, sets, reps, weightKg, restSec }) => ({ name, sets, reps, weightKg, restSec })),
  });

// The dates a save writes: the chosen day, or for "every day" also every training day of that week from today on
// that has no logged own workout yet.
export function scheduleDates(input: {
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly weekDates: readonly LocalDate[];
  readonly trainingDays: readonly number[];
  readonly loggedDates: ReadonlySet<LocalDate>;
  readonly isoWeekdayOf: (date: LocalDate) => number;
  readonly allWeek: boolean;
}): LocalDate[] {
  if (!input.allWeek) return [input.date];
  const open = input.weekDates.filter(
    (day) => day >= input.today && input.trainingDays.includes(input.isoWeekdayOf(day)) && !input.loggedDates.has(day),
  );
  return [...new Set([...open, input.date])].sort();
}

export const builderFingerprint = (form: BuilderForm, dates: readonly LocalDate[]): string => JSON.stringify({ form, dates });

// Keys are created once per distinct content: a retry of the same save reuses them, so the request repeats exactly.
export function keysFor(
  previous: BuilderKeys | null,
  fingerprint: string,
  counts: { readonly exercises: number; readonly days: number },
  newId: () => string,
): BuilderKeys {
  if (previous?.fingerprint === fingerprint) return previous;
  return {
    fingerprint,
    workoutKey: newId(),
    exerciseKeys: Array.from({ length: counts.exercises }, () => newId()),
    entryIds: Array.from({ length: counts.days }, () => newId()),
  };
}

// Reps is one value: the contract's repsMin and repsMax both take it.
export function scheduleRequest(input: {
  readonly blockTitle: string;
  readonly form: BuilderForm;
  readonly dates: readonly LocalDate[];
  readonly keys: BuilderKeys;
}) {
  const { form, keys } = input;
  return {
    blockTitle: input.blockTitle,
    workouts: [
      {
        key: keys.workoutKey,
        title: form.title.trim(),
        exercises: form.exercises.map((exercise, position) => ({
          key: keys.exerciseKeys[position],
          name: exercise.name.trim(),
          sets: exercise.sets,
          repsMin: exercise.reps,
          repsMax: exercise.reps,
          weightKg: exercise.weightKg,
          restSec: exercise.restSec,
          note: null,
        })),
      },
    ],
    days: input.dates.map((date, position) => ({ entryId: keys.entryIds[position], date, workoutKey: keys.workoutKey })),
  };
}

// Minutes shown while editing (mockup «мин»). The row id stands in for the key that save creates later.
export const formMinutes = (form: BuilderForm): number =>
  workoutMinutes({
    exercises: form.exercises.map((exercise) => ({
      key: exercise.rowId,
      name: exercise.name,
      sets: exercise.sets,
      repsMin: exercise.reps,
      repsMax: exercise.reps,
      weightKg: exercise.weightKg,
      restSec: exercise.restSec,
      note: null,
    })),
  });
