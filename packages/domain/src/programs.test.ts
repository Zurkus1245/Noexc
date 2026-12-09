import { ScheduleWorkoutsRequestSchema, WorkoutSchema, type LocalDate, type Workout } from '@noexcuse/contracts';
import { describe, expect, it } from 'vitest';
import { addDays } from './calendar';
import {
  PROGRAM_TEMPLATES,
  fillableWeekStart,
  isTimedExercise,
  layOutTemplate,
  suggestTemplate,
  templateMinutes,
  workoutMinutes,
  type ProgramTemplate,
} from './programs';

const uuid = (n: number) => `123e4567-e89b-42d3-a456-${String(n).padStart(12, '0')}`;
const TITLE_MAX = 80;

const template = (id: string): ProgramTemplate => {
  const found = PROGRAM_TEMPLATES.find((item) => item.id === id);
  if (!found) throw new Error(`No template ${id}`);
  return found;
};

const SL5 = template('sl5');
const HOME = template('home');

const workoutAt = (item: ProgramTemplate, index: number): Workout => {
  const found = item.workouts[index];
  if (!found) throw new Error(`${item.id} has no workout ${index}`);
  return found;
};

const exercise = (name: string, sets: number, reps: number, restSec: number | null) => ({
  key: uuid(900),
  name,
  sets,
  repsMin: reps,
  repsMax: reps,
  weightKg: null,
  restSec,
  note: null,
});

describe('PROGRAM_TEMPLATES', () => {
  it('ports all five templates in mockup order', () => {
    expect(PROGRAM_TEMPLATES.map((item) => item.id)).toEqual(['sl5', 'rfb', 'home', 'ul4', 'ppl']);
  });

  it.each(PROGRAM_TEMPLATES.map((item) => [item.id, item] as const))('%s: workouts pass WorkoutSchema', (_id, item) => {
    for (const workout of item.workouts) {
      expect(WorkoutSchema.safeParse(workout).success).toBe(true);
    }
  });

  it.each(PROGRAM_TEMPLATES.map((item) => [item.id, item] as const))(
    '%s: a schedule of its workouts passes ScheduleWorkoutsRequestSchema',
    (_id, item) => {
      const days = item.workouts.map((workout, index) => ({
        entryId: uuid(index + 1),
        date: addDays('2026-11-23', index) as LocalDate,
        workoutKey: workout.key,
      }));
      const request = { blockTitle: item.name, workouts: item.workouts, days };
      expect(ScheduleWorkoutsRequestSchema.safeParse(request).success).toBe(true);
    },
  );

  it('keeps every key unique across all templates, workouts and exercises', () => {
    const keys = PROGRAM_TEMPLATES.flatMap((item) =>
      item.workouts.flatMap((workout) => [workout.key, ...workout.exercises.map((entry) => entry.key)]),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps every template name and workout title within the title limit', () => {
    for (const item of PROGRAM_TEMPLATES) {
      expect(item.name.length).toBeLessThanOrEqual(TITLE_MAX);
      for (const workout of item.workouts) {
        expect(workout.title.length).toBeLessThanOrEqual(TITLE_MAX);
      }
    }
  });

  it('keeps the StrongLifts sets, reps and rest as in the mockup', () => {
    const squat = workoutAt(SL5, 0).exercises[0];
    expect(squat).toMatchObject({ name: 'Присед со штангой', sets: 5, repsMin: 5, repsMax: 5, restSec: 180, weightKg: null });
    const deadlift = workoutAt(SL5, 1).exercises[2];
    expect(deadlift).toMatchObject({ name: 'Становая тяга', sets: 1, repsMin: 5, restSec: 300 });
  });
});

describe('suggestTemplate', () => {
  it.each([
    [0, 'sl5'],
    [1, 'sl5'],
    [3, 'sl5'],
    [4, 'ul4'],
    [5, 'ul4'],
    [6, 'ppl'],
    [7, 'ppl'],
  ])('%i training days suggest %s', (days, id) => {
    expect(suggestTemplate(days).id).toBe(id);
  });
});

describe('isTimedExercise', () => {
  it('treats a name ending in ", сек" as a timed exercise, where reps are seconds', () => {
    expect(isTimedExercise('Планка, сек')).toBe(true);
    expect(isTimedExercise('Планка, сек  ')).toBe(true);
    expect(isTimedExercise('Присед со штангой')).toBe(false);
  });
});

describe('workoutMinutes', () => {
  it('sums sets times (reps times four seconds plus rest) and rounds to five minutes', () => {
    // Three exercises of 5 × (5 × 4 s + 180 s) = 1000 s each: 3000 s is 50 minutes.
    expect(workoutMinutes(workoutAt(SL5, 0))).toBe(50);
  });

  it('counts a timed exercise in seconds, not as repetitions times four', () => {
    // Plank 3 × (60 s + 60 s) = 360 s; squats 4 × (40 s + 60 s) = 400 s; total 760 s, about 12.7 min, rounds to 15.
    const plankAndSquats = { exercises: [exercise('Планка, сек', 3, 60, 60), exercise('Приседания без веса', 4, 10, 60)] };
    expect(workoutMinutes(plankAndSquats)).toBe(15);
  });

  it('never goes below ten minutes', () => {
    expect(workoutMinutes({ exercises: [exercise('Присед', 1, 5, 0)] })).toBe(10);
  });

  it('treats a missing rest as no rest', () => {
    // 2 × (5 × 4 s) = 40 s: below the floor, so ten minutes.
    expect(workoutMinutes({ exercises: [exercise('Присед', 2, 5, null)] })).toBe(10);
  });

  it('matches the full-body home workout', () => {
    // Six exercises total 2091 s, about 34.9 min, rounds to 35.
    expect(workoutMinutes(workoutAt(HOME, 0))).toBe(35);
  });
});

describe('templateMinutes', () => {
  it('averages the rounded workout minutes of the days and rounds to five minutes', () => {
    // StrongLifts day A 50 min, day B 2320 s (about 38.7 min, rounds to 40): mean 45.
    expect(templateMinutes(SL5)).toBe(45);
  });

  it('equals the single workout of a one-workout template', () => {
    expect(templateMinutes(HOME)).toBe(35);
  });
});

describe('fillableWeekStart', () => {
  // 2026-11-29 is a Sunday, 2026-11-23 the Monday of its week.
  const SUNDAY: LocalDate = '2026-11-29';

  it('keeps the current week when Sunday is a training day', () => {
    expect(fillableWeekStart([1, 3, 7], SUNDAY)).toBe('2026-11-23');
  });

  it('moves to the next week when Sunday is not a training day', () => {
    expect(fillableWeekStart([1, 3, 5], SUNDAY)).toBe('2026-11-30');
  });

  it('moves to the next week when no training days are set', () => {
    expect(fillableWeekStart([], SUNDAY)).toBe('2026-11-30');
  });

  it('keeps the current week while a training day from today on is left', () => {
    // Tuesday 2026-11-24: Tuesday itself still counts.
    expect(fillableWeekStart([2], '2026-11-24')).toBe('2026-11-23');
    expect(fillableWeekStart([1], '2026-11-24')).toBe('2026-11-30');
  });
});

describe('layOutTemplate', () => {
  const weekStart: LocalDate = '2026-11-23';
  const noLocks = new Set<LocalDate>();
  const [workoutA, workoutB] = SL5.workouts.map((workout) => workout.key);

  it('rotates the workouts over the training days in weekday order', () => {
    expect(
      layOutTemplate({ template: SL5, trainingDays: [5, 1, 3], weekStart, today: '2026-11-20', lockedDates: noLocks }),
    ).toEqual([
      { date: '2026-11-23', workoutKey: workoutA },
      { date: '2026-11-25', workoutKey: workoutB },
      { date: '2026-11-27', workoutKey: workoutA },
    ]);
  });

  it('skips past days but keeps their turn in the rotation', () => {
    expect(
      layOutTemplate({ template: SL5, trainingDays: [1, 3, 5], weekStart, today: '2026-11-24', lockedDates: noLocks }),
    ).toEqual([
      { date: '2026-11-25', workoutKey: workoutB },
      { date: '2026-11-27', workoutKey: workoutA },
    ]);
  });

  it('leaves out locked dates and keeps the turn of the others', () => {
    expect(
      layOutTemplate({
        template: SL5,
        trainingDays: [1, 3, 5],
        weekStart,
        today: '2026-11-20',
        lockedDates: new Set<LocalDate>(['2026-11-25']),
      }),
    ).toEqual([
      { date: '2026-11-23', workoutKey: workoutA },
      { date: '2026-11-27', workoutKey: workoutA },
    ]);
  });

  it('lays out the next week in full when it starts after today', () => {
    expect(
      layOutTemplate({ template: SL5, trainingDays: [1, 3, 5], weekStart: '2026-11-30', today: '2026-11-29', lockedDates: noLocks }),
    ).toEqual([
      { date: '2026-11-30', workoutKey: workoutA },
      { date: '2026-12-02', workoutKey: workoutB },
      { date: '2026-12-04', workoutKey: workoutA },
    ]);
  });

  it('gives every day the single workout of a one-workout template', () => {
    const laid = layOutTemplate({ template: HOME, trainingDays: [2, 4, 6], weekStart, today: '2026-11-20', lockedDates: noLocks });
    const homeKey = workoutAt(HOME, 0).key;
    expect(laid.map((item) => item.workoutKey)).toEqual([homeKey, homeKey, homeKey]);
  });
});
