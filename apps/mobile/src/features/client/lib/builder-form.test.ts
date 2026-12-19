import { PLAN_LIMITS, ScheduleWorkoutsRequestSchema, type CalendarEntry, type Workout } from '@noexcuse/contracts';
import { isoWeekday } from '@noexcuse/domain';
import {
  addExercise,
  builderFingerprint,
  exerciseStepRule,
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
  stepExercise,
  typeExercise,
  type BuilderForm,
} from './builder-form';
import { TIMED_REPS_STEP } from '../../../shared/forms/exercise-steps';

const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const TODAY = '2026-12-03';
const LINK_ID = '77777777-7777-4777-8777-777777777777';
const LOG_REF = { id: '66666666-6666-4666-8666-666666666666', status: 'in_progress' } as const;
const WEEK = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];

let counter = 0;
const newId = () => {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
};

const workout: Workout = {
  key: WORKOUT_KEY,
  title: 'Leg day',
  exercises: [{ key: EXERCISE_KEY, name: 'Back squat', sets: 4, repsMin: 5, repsMax: 5, weightKg: 100, restSec: null, note: 'slow' }],
};

const entry = (patch: Partial<CalendarEntry>): CalendarEntry => ({
  id: EXERCISE_KEY,
  linkId: null,
  clientId: EXERCISE_KEY,
  coachId: null,
  date: TODAY,
  workoutKey: WORKOUT_KEY,
  blockTitle: 'Свои тренировки',
  workout,
  dayStatus: 'set',
  log: null,
  ...patch,
} as CalendarEntry);

const form = (exercises: BuilderForm['exercises'] = []): BuilderForm => ({ title: 'Моя тренировка', exercises });

describe('initialForm', () => {
  it('prefills the title and exercises of the own workout', () => {
    const prefilled = initialForm(ownWorkout([entry({})]), 'Моя тренировка', newId);
    expect(prefilled.title).toBe('Leg day');
    expect(prefilled.exercises).toEqual([
      expect.objectContaining({ name: 'Back squat', sets: 4, reps: 5, weightKg: 100, restSec: null }),
    ]);
  });

  it('starts empty under the default title when the day has no own workout', () => {
    expect(initialForm(ownWorkout([entry({ linkId: LINK_ID })]), 'Моя тренировка', newId)).toEqual({
      title: 'Моя тренировка',
      exercises: [],
    });
  });
});

describe('loggedOwnDates', () => {
  it('lists own days with a log and ignores coach days', () => {
    const entries = [entry({ date: '2026-12-01', log: LOG_REF }), entry({ date: '2026-12-02', linkId: LINK_ID, log: LOG_REF })];
    expect([...loggedOwnDates(entries)]).toEqual(['2026-12-01']);
  });
});

describe('typed values', () => {
  const base = form([newExercise('row-1', 'Back squat')]);

  it('takes a value the contract accepts, a comma as a decimal point, and a blank as an empty weight', () => {
    expect(typeExercise(base, 0, 'weightKg', '102,5').exercises[0]?.weightKg).toBe(102.5);
    expect(typeExercise(base, 0, 'sets', '6').exercises[0]?.sets).toBe(6);
    expect(typeExercise(typeExercise(base, 0, 'weightKg', '40'), 0, 'weightKg', ' ').exercises[0]?.weightKg).toBeNull();
  });

  it('leaves the form as it was for a value outside the limits, off the grid or not a number', () => {
    expect(typeExercise(base, 0, 'sets', '0')).toBe(base);
    expect(typeExercise(base, 0, 'sets', '')).toBe(base);
    expect(typeExercise(base, 0, 'weightKg', '10.1')).toBe(base);
    expect(typeExercise(base, 0, 'reps', 'abc')).toBe(base);
  });
});

describe('steps', () => {
  it('uses the contract steps: sets 1, weight 2.5, rest 15', () => {
    const base = form([newExercise('row-1', 'Back squat')]);
    expect(stepExercise(base, 0, 'sets', 1).exercises[0]?.sets).toBe(4);
    expect(stepExercise(base, 0, 'weightKg', 1).exercises[0]?.weightKg).toBe(2.5);
    expect(stepExercise(base, 0, 'restSec', -1).exercises[0]?.restSec).toBe(75);
  });

  it('keeps an empty weight null when lowered and starts it at one step when raised', () => {
    const base = form([newExercise('row-1', 'Back squat')]);
    expect(stepExercise(base, 0, 'weightKg', -1).exercises[0]?.weightKg).toBeNull();
    expect(stepExercise(stepExercise(base, 0, 'weightKg', 1), 0, 'weightKg', -1).exercises[0]?.weightKg).toBe(0);
  });

  it('clamps sets to the contract minimum', () => {
    const base = form([newExercise('row-1', 'Back squat')]);
    const once = stepExercise(base, 0, 'sets', -1);
    const twice = stepExercise(once, 0, 'sets', -1);
    const thrice = stepExercise(twice, 0, 'sets', -1);
    expect(thrice.exercises[0]?.sets).toBe(PLAN_LIMITS.setsMin);
  });

  it('moves timed exercises by 5 seconds, other exercises by one rep', () => {
    expect(exerciseStepRule(newExercise('a', 'Планка, сек'), 'reps').step).toBe(TIMED_REPS_STEP);
    expect(exerciseStepRule(newExercise('a', 'Back squat'), 'reps').step).toBe(1);
    const plank = stepExercise(form([newExercise('row-1', 'Планка, сек')]), 0, 'reps', 1);
    expect(plank.exercises[0]?.reps).toBe(10 + TIMED_REPS_STEP);
  });
});

describe('list edits', () => {
  const first = newExercise('row-1', 'Back squat');
  const second = newExercise('row-2', 'Жим штанги лёжа');

  it('moves an exercise up and down and stays put at the ends', () => {
    const base = form([first, second]);
    expect(moveExercise(base, 1, -1).exercises.map((e) => e.rowId)).toEqual(['row-2', 'row-1']);
    expect(moveExercise(base, 0, -1)).toBe(base);
    expect(moveExercise(base, 1, 1)).toBe(base);
  });

  it('removes an exercise and adds one at the end', () => {
    const base = form([first, second]);
    expect(removeExercise(base, 0).exercises.map((e) => e.rowId)).toEqual(['row-2']);
    expect(addExercise(base, newExercise('row-3', 'Отжимания')).exercises.at(-1)?.name).toBe('Отжимания');
  });
});

describe('isFormChanged', () => {
  it('ignores row ids and detects content changes', () => {
    const base = form([newExercise('row-1', 'Back squat')]);
    expect(isFormChanged(base, form([newExercise('row-9', 'Back squat')]))).toBe(false);
    expect(isFormChanged(base, stepExercise(base, 0, 'sets', 1))).toBe(true);
  });
});


describe('keysFor', () => {
  it('reuses the keys while the content is the same and creates new ones when it changes', () => {
    const first = keysFor(null, 'a', { exercises: 2, days: 1 }, newId);
    expect(keysFor(first, 'a', { exercises: 2, days: 1 }, newId)).toBe(first);
    const changed = keysFor(first, 'b', { exercises: 2, days: 1 }, newId);
    expect(changed.workoutKey).not.toBe(first.workoutKey);
    expect(changed.exerciseKeys).toHaveLength(2);
    expect(changed.entryIds).toHaveLength(1);
  });
});

describe('scheduleRequest', () => {
  it('builds a valid request with new keys, one reps value and the day entries', () => {
    const base = form([{ ...newExercise('row-1', '  Back squat '), reps: 8 }]);
    const dates = ['2026-12-02', '2026-12-04'];
    const keys = keysFor(null, builderFingerprint(base, dates), { exercises: 1, days: 2 }, newId);
    const body = scheduleRequest({ blockTitle: 'Свои тренировки', form: base, dates, keys });

    expect(ScheduleWorkoutsRequestSchema.safeParse(body).success).toBe(true);
    expect(body.workouts[0]?.exercises[0]).toEqual(
      expect.objectContaining({ name: 'Back squat', repsMin: 8, repsMax: 8, note: null, key: keys.exerciseKeys[0] }),
    );
    expect(body.days.map((day) => day.date)).toEqual(dates);
    expect(body.days.every((day) => day.workoutKey === keys.workoutKey)).toBe(true);
  });

  it('fails the contract when the title is empty', () => {
    const base = form([newExercise('row-1', 'Back squat')]);
    const dates = ['2026-12-02'];
    const keys = keysFor(null, builderFingerprint(base, dates), { exercises: 1, days: 1 }, newId);
    const body = scheduleRequest({ blockTitle: 'Свои тренировки', form: { ...base, title: '  ' }, dates, keys });
    expect(ScheduleWorkoutsRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('scheduleDates', () => {
  // 2026-12-03 is a Thursday: Mon 30 Nov and Wed 2 Dec are past, Fri 4 Dec is the open training day.
  const base = {
    today: TODAY,
    weekDates: WEEK,
    trainingDays: [1, 3, 5],
    isoWeekdayOf: isoWeekday,
  };

  it('saves only the chosen day when not every day is asked', () => {
    expect(scheduleDates({ ...base, date: '2026-12-02', loggedDates: new Set(), allWeek: false })).toEqual(['2026-12-02']);
  });

  it('saves every open training day of the week plus the chosen day', () => {
    expect(scheduleDates({ ...base, date: '2026-12-02', loggedDates: new Set(), allWeek: true })).toEqual(['2026-12-02', '2026-12-04']);
  });

  it('leaves logged days out of an every-day save', () => {
    expect(scheduleDates({ ...base, date: '2026-12-02', loggedDates: new Set(['2026-12-04']), allWeek: true })).toEqual(['2026-12-02']);
  });

  it('does not repeat the chosen day', () => {
    expect(scheduleDates({ ...base, date: '2026-12-04', loggedDates: new Set(), allWeek: true })).toEqual(['2026-12-04']);
  });
});
