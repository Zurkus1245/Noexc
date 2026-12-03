import type { LocalDate, SetLog, StrengthExercise, StrengthPoint, Workout, WorkoutRecord } from '@noexcuse/contracts';

// Epley estimate is meaningful only for a short, heavy set; longer sets are not compared on a 1RM scale.
export const EPLEY_REPS_MIN = 1;
export const EPLEY_REPS_MAX = 10;
const EPLEY_DIVISOR = 30;
const KG_DECIMALS = 10;

export type LiftSet = Pick<SetLog, 'exerciseKey' | 'reps' | 'weightKg'>;

export type SessionLift = {
  exerciseKey: string;
  key: string;
  name: string;
  oneRepMaxKg: number;
  weightKg: number;
  reps: number;
};

// Epley: weight × (1 + reps / 30), one decimal. Null when the set cannot be compared (no weight, reps out of 1–10).
export function epley1rm(weightKg: number | null, reps: number): number | null {
  if (weightKg === null || weightKg <= 0 || reps < EPLEY_REPS_MIN || reps > EPLEY_REPS_MAX) return null;
  return Math.round(weightKg * (1 + reps / EPLEY_DIVISOR) * KG_DECIMALS) / KG_DECIMALS;
}

// Exercise identity across workouts: case, the Russian ё/е letter and repeated spaces do not make a different exercise.
export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase().replaceAll('ё', 'е');
}

// The best comparable set per exercise name in one workout; sets of exercises missing from the snapshot are ignored.
export function bestLiftsOf(workout: Workout, sets: readonly LiftSet[]): SessionLift[] {
  const names = new Map(workout.exercises.map((exercise) => [exercise.key, exercise.name]));
  const best = new Map<string, SessionLift>();
  for (const set of sets) {
    const name = names.get(set.exerciseKey);
    const oneRepMaxKg = epley1rm(set.weightKg, set.reps);
    if (name === undefined || oneRepMaxKg === null || set.weightKg === null) continue;
    const key = normalizeExerciseName(name);
    const current = best.get(key);
    if (current === undefined || oneRepMaxKg > current.oneRepMaxKg) {
      best.set(key, { exerciseKey: set.exerciseKey, key, name, oneRepMaxKg, weightKg: set.weightKg, reps: set.reps });
    }
  }
  return [...best.values()];
}

// One point per date: the date's best value. Input order breaks ties; output is chronological.
export function bestPerDate<T extends { date: LocalDate; oneRepMaxKg: number }>(points: readonly T[]): T[] {
  const best = new Map<LocalDate, T>();
  for (const point of points) {
    const current = best.get(point.date);
    if (current === undefined || point.oneRepMaxKg > current.oneRepMaxKg) best.set(point.date, point);
  }
  return [...best.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// Items in chronological order; an item is a record when it strictly beats every earlier one (the first is a record).
export function recordsOf<T>(items: readonly T[], valueOf: (item: T) => number): T[] {
  const records: T[] = [];
  let top = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    const value = valueOf(item);
    if (value > top) {
      records.push(item);
      top = value;
    }
  }
  return records;
}

export type RecordSession = { id: string; workout: Workout; sets: readonly LiftSet[] };

// Records of every session in the history, which is chronological. A session's records never depend on later ones.
export function recordsBySession(history: readonly RecordSession[]): Map<string, WorkoutRecord[]> {
  const bySeries = new Map<string, { sessionId: string; lift: SessionLift }[]>();
  for (const session of history) {
    for (const lift of bestLiftsOf(session.workout, session.sets)) {
      const series = bySeries.get(lift.key) ?? [];
      series.push({ sessionId: session.id, lift });
      bySeries.set(lift.key, series);
    }
  }
  const records = new Map<string, WorkoutRecord[]>();
  for (const series of bySeries.values()) {
    for (const { sessionId, lift } of recordsOf(series, (entry) => entry.lift.oneRepMaxKg)) {
      const list = records.get(sessionId) ?? [];
      list.push({ exerciseKey: lift.exerciseKey, oneRepMaxKg: lift.oneRepMaxKg });
      records.set(sessionId, list);
    }
  }
  return records;
}

export type StrengthSession = { date: LocalDate; workout: Workout; sets: readonly LiftSet[] };

// Per exercise name: one point per date (the date's best Epley set) and the best point of the range. Sessions are chronological.
export function strengthSeries(sessions: readonly StrengthSession[]): StrengthExercise[] {
  const groups = new Map<string, { name: string; points: StrengthPoint[] }>();
  for (const session of sessions) {
    for (const lift of bestLiftsOf(session.workout, session.sets)) {
      const group = groups.get(lift.key) ?? { name: lift.name, points: [] };
      group.name = lift.name;
      group.points.push({ date: session.date, oneRepMaxKg: lift.oneRepMaxKg, weightKg: lift.weightKg, reps: lift.reps });
      groups.set(lift.key, group);
    }
  }
  return [...groups.values()]
    .flatMap(({ name, points }) => {
      const dated = bestPerDate(points);
      const best = dated.reduce<StrengthPoint | undefined>(
        (top, point) => (top === undefined || point.oneRepMaxKg > top.oneRepMaxKg ? point : top),
        undefined,
      );
      return best === undefined ? [] : [{ name, points: dated, best }];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
