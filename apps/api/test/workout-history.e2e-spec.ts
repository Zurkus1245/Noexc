import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  type PlanContent,
  StrengthSeriesResponseSchema,
  WorkoutHistoryResponseSchema,
  WorkoutLogSchema,
} from '@noexcuse/contracts';
import { addDays, todayInTimeZone } from '@noexcuse/domain';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { createTestApp, resetDatabase } from './support';

const CLIENT_TIMEZONE = 'Europe/Berlin';
const DAY_MS = 24 * 60 * 60 * 1000;
const LOGS_PATH = '/v1/client/workout-logs';
const HISTORY_PATH = '/v1/client/workout-logs';
const STRENGTH_PATH = '/v1/client/progress/strength';

// Plan order is the snapshot order: the index of each exercise is stable across the tests below.
const SQUAT = 0;
const BENCH_LOWERCASE_SPACED = 1;
const BENCH = 2;
const DEADLIFT = 3;
const PLAN_EXERCISES = ['Присед', 'жим  лежа', 'Жим лёжа', 'Тяга'];

type Lift = { exercise: number; reps: number; weightKg: number | null };
type Trainee = { auth: string; id: string; workoutKey: string };
type Setup = { coach: Actor; client: Trainee; other: Trainee };

describe('workout history, records and strength series', () => {
  let app: INestApplication;
  // Shifts the server clock by whole days: a log can only start on the client's local today.
  let clockOffsetMs = 0;

  beforeAll(async () => {
    app = await createTestApp({ clock: { now: () => new Date(Date.now() + clockOffsetMs) } });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    clockOffsetMs = 0;
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const today = () => todayInTimeZone(CLIENT_TIMEZONE, new Date());
  const dayAt = (offset: number) => addDays(today(), offset);
  const planPath = (client: Actor) => `/v1/coach/clients/${client.id}/plan`;
  const calendarPath = (client: Actor) => `/v1/coach/clients/${client.id}/calendar`;
  const history = (client: Actor, from: string, to: string) =>
    api().get(HISTORY_PATH).query({ from, to }).set('Authorization', client.auth);
  const strength = (client: Actor, from: string, to: string) =>
    api().get(STRENGTH_PATH).query({ from, to }).set('Authorization', client.auth);
  const readLog = (client: Actor, logId: string) => api().get(`${LOGS_PATH}/${logId}`).set('Authorization', client.auth);

  const planFor = (workoutKey: string): PlanContent => ({
    blocks: [
      {
        key: randomUUID(),
        title: 'Strength',
        workouts: [
          {
            key: workoutKey,
            title: 'Push',
            exercises: PLAN_EXERCISES.map((name) => ({
              key: randomUUID(),
              name,
              sets: 3,
              repsMin: 1,
              repsMax: 10,
              weightKg: null,
              restSec: null,
              note: null,
            })),
          },
        ],
      },
    ],
  });

  async function trainee(coach: Actor, role: 'client'): Promise<Trainee> {
    const actor = await signIn(app, role);
    await linkBetween(app, coach, actor);
    const workoutKey = randomUUID();
    await api().put(planPath(actor)).set('Authorization', coach.auth).send({ baseVersion: 0, content: planFor(workoutKey) }).expect(200);
    return { ...actor, workoutKey };
  }

  async function setup(): Promise<Setup> {
    const coach = await signIn(app, 'coach');
    return { coach, client: await trainee(coach, 'client'), other: await trainee(coach, 'client') };
  }

  // Starts today's workout (shifted by dayOffset days), logs the lifts and completes it unless told to stay open.
  async function train(s: Setup, who: Trainee, dayOffset: number, lifts: Lift[], { complete = true } = {}): Promise<string> {
    clockOffsetMs = dayOffset * DAY_MS;
    const entryId = randomUUID();
    await api()
      .post(calendarPath(who))
      .set('Authorization', s.coach.auth)
      .send({ id: entryId, date: dayAt(dayOffset), workoutKey: who.workoutKey })
      .expect(201);
    const started = await api()
      .post(LOGS_PATH)
      .set('Authorization', who.auth)
      .send({ id: randomUUID(), calendarEntryId: entryId })
      .expect(201);
    const log = WorkoutLogSchema.parse(started.body);
    const setsByExercise = new Map<number, number>();
    for (const lift of lifts) {
      const setIndex = (setsByExercise.get(lift.exercise) ?? 0) + 1;
      setsByExercise.set(lift.exercise, setIndex);
      await api()
        .put(`${LOGS_PATH}/${log.id}/sets/${randomUUID()}`)
        .set('Authorization', who.auth)
        .send({ exerciseKey: log.workout.exercises[lift.exercise]?.key, setIndex, reps: lift.reps, weightKg: lift.weightKg })
        .expect(200);
    }
    if (complete) {
      await api()
        .post(`${LOGS_PATH}/${log.id}/complete`)
        .set('Authorization', who.auth)
        .send({ rpe: 7, wellbeing: 'good', comment: null })
        .expect(200);
    }
    return log.id;
  }

  // Three completed days: +1 (squat 100×5, bench 60×5, deadlift 80×5), +2 (squat 100×3, bench 65×5), +3 (squat 105×5).
  async function trainThreeDays(s: Setup): Promise<{ day1: string; day2: string; day3: string }> {
    const day1 = await train(s, s.client, 1, [
      { exercise: SQUAT, reps: 5, weightKg: 100 },
      { exercise: BENCH_LOWERCASE_SPACED, reps: 5, weightKg: 60 },
      { exercise: DEADLIFT, reps: 5, weightKg: 80 },
    ]);
    const day2 = await train(s, s.client, 2, [
      { exercise: SQUAT, reps: 3, weightKg: 100 },
      { exercise: BENCH, reps: 5, weightKg: 65 },
    ]);
    const day3 = await train(s, s.client, 3, [
      { exercise: SQUAT, reps: 5, weightKg: 105 },
      { exercise: SQUAT, reps: 12, weightKg: 200 },
      { exercise: BENCH, reps: 5, weightKg: 50 },
      { exercise: DEADLIFT, reps: 10, weightKg: null },
    ]);
    return { day1, day2, day3 };
  }

  const exerciseNamed = <T extends { name: string }>(items: T[], name: string): T | undefined => items.find((item) => item.name === name);

  it('returns an empty history and an empty strength series for a client without completed workouts', async () => {
    const s = await setup();
    const from = dayAt(-30);
    const to = dayAt(30);

    const list = await history(s.client, from, to).expect(200);
    expect(WorkoutHistoryResponseSchema.parse(list.body)).toEqual({ items: [] });
    const series = await strength(s.client, from, to).expect(200);
    expect(StrengthSeriesResponseSchema.parse(series.body)).toEqual({ exercises: [] });
  });

  it('lists completed workouts newest first and leaves out an in-progress one', async () => {
    const s = await setup();
    const { day1, day3 } = await trainThreeDays(s);
    await train(s, s.client, 4, [{ exercise: SQUAT, reps: 5, weightKg: 150 }], { complete: false });

    const body = WorkoutHistoryResponseSchema.parse((await history(s.client, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(body.items.map((item) => item.date)).toEqual([dayAt(3), dayAt(2), dayAt(1)]);
    expect(body.items[0]).toMatchObject({ id: day3, title: 'Push', sets: 4, volumeKg: 3175, rpe: 7 });
    expect(body.items[2]).toMatchObject({ id: day1, sets: 3, volumeKg: 1200 });
    expect(body.items.every((item) => item.completedAt !== null)).toBe(true);
  });

  it('limits the history to the requested dates', async () => {
    const s = await setup();
    const { day2 } = await trainThreeDays(s);

    const body = WorkoutHistoryResponseSchema.parse((await history(s.client, dayAt(2), dayAt(2)).expect(200)).body);
    expect(body.items.map((item) => item.id)).toEqual([day2]);
  });

  it('builds the strength series per exercise name, one best point per date, and skips sets that have no comparable 1RM', async () => {
    const s = await setup();
    await trainThreeDays(s);

    const series = StrengthSeriesResponseSchema.parse((await strength(s.client, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(series.exercises.map((exercise) => exercise.name).sort()).toEqual(['Жим лёжа', 'Присед', 'Тяга']);

    const squat = exerciseNamed(series.exercises, 'Присед');
    expect(squat?.points).toEqual([
      { date: dayAt(1), oneRepMaxKg: 116.7, weightKg: 100, reps: 5 },
      { date: dayAt(2), oneRepMaxKg: 110, weightKg: 100, reps: 3 },
      { date: dayAt(3), oneRepMaxKg: 122.5, weightKg: 105, reps: 5 },
    ]);
    expect(squat?.best).toEqual({ date: dayAt(3), oneRepMaxKg: 122.5, weightKg: 105, reps: 5 });

    // Both bench names are one exercise: the spaced lowercase name and the ё spelling.
    const bench = exerciseNamed(series.exercises, 'Жим лёжа');
    expect(bench?.points.map((point) => point.date)).toEqual([dayAt(1), dayAt(2), dayAt(3)]);
    expect(bench?.best).toEqual({ date: dayAt(2), oneRepMaxKg: 75.8, weightKg: 65, reps: 5 });

    // A bodyweight set has no weight, so the deadlift has the one dated point.
    expect(exerciseNamed(series.exercises, 'Тяга')?.points).toEqual([{ date: dayAt(1), oneRepMaxKg: 93.3, weightKg: 80, reps: 5 }]);
  });

  it('sets records on a completed log only when it beats every earlier completed log of the exercise', async () => {
    const s = await setup();
    const { day1, day2, day3 } = await trainThreeDays(s);

    const first = WorkoutLogSchema.parse((await readLog(s.client, day1).expect(200)).body);
    expect(first.records).toEqual([
      { exerciseKey: first.workout.exercises[SQUAT]?.key, oneRepMaxKg: 116.7 },
      { exerciseKey: first.workout.exercises[BENCH_LOWERCASE_SPACED]?.key, oneRepMaxKg: 70 },
      { exerciseKey: first.workout.exercises[DEADLIFT]?.key, oneRepMaxKg: 93.3 },
    ]);

    const second = WorkoutLogSchema.parse((await readLog(s.client, day2).expect(200)).body);
    expect(second.records).toEqual([{ exerciseKey: second.workout.exercises[BENCH]?.key, oneRepMaxKg: 75.8 }]);

    const third = WorkoutLogSchema.parse((await readLog(s.client, day3).expect(200)).body);
    expect(third.records).toEqual([{ exerciseKey: third.workout.exercises[SQUAT]?.key, oneRepMaxKg: 122.5 }]);
  });

  it('returns the records in the completion answer and none while the log is in progress', async () => {
    const s = await setup();
    const logId = await train(s, s.client, 1, [{ exercise: SQUAT, reps: 5, weightKg: 100 }], { complete: false });
    const open = WorkoutLogSchema.parse((await readLog(s.client, logId).expect(200)).body);
    expect(open).toMatchObject({ status: 'in_progress', records: [] });

    await api()
      .post(`${LOGS_PATH}/${logId}/complete`)
      .set('Authorization', s.client.auth)
      .send({ rpe: null, wellbeing: null, comment: null })
      .expect(200)
      .expect((res) => expect(WorkoutLogSchema.parse(res.body).records).toEqual([expect.objectContaining({ oneRepMaxKg: 116.7 })]));
  });

  it('shows a single workout as its own record and as the only strength point', async () => {
    const s = await setup();
    const logId = await train(s, s.client, 1, [{ exercise: SQUAT, reps: 1, weightKg: 140 }]);

    const series = StrengthSeriesResponseSchema.parse((await strength(s.client, dayAt(0), dayAt(1)).expect(200)).body);
    expect(series.exercises).toEqual([
      {
        name: 'Присед',
        points: [{ date: dayAt(1), oneRepMaxKg: 144.7, weightKg: 140, reps: 1 }],
        best: { date: dayAt(1), oneRepMaxKg: 144.7, weightKg: 140, reps: 1 },
      },
    ]);
    const log = WorkoutLogSchema.parse((await readLog(s.client, logId).expect(200)).body);
    expect(log.records).toEqual([{ exerciseKey: log.workout.exercises[SQUAT]?.key, oneRepMaxKg: 144.7 }]);
  });

  it('never shows the workouts of another client in the history, the strength series or the records', async () => {
    const s = await setup();
    await trainThreeDays(s);
    await train(s, s.other, 1, [{ exercise: SQUAT, reps: 1, weightKg: 300 }]);

    const list = WorkoutHistoryResponseSchema.parse((await history(s.client, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(list.items).toHaveLength(3);
    const series = StrengthSeriesResponseSchema.parse((await strength(s.client, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(exerciseNamed(series.exercises, 'Присед')?.best.oneRepMaxKg).toBe(122.5);

    const otherList = WorkoutHistoryResponseSchema.parse((await history(s.other, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(otherList.items).toHaveLength(1);
    const otherSeries = StrengthSeriesResponseSchema.parse((await strength(s.other, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(otherSeries.exercises.map((exercise) => exercise.name)).toEqual(['Присед']);
  });

  it('shows the coach the history and strength of the current link only, never to another coach', async () => {
    const s = await setup();
    await trainThreeDays(s);
    const coachGet = (path: string, client: Actor, coach: Actor = s.coach) =>
      api().get(`/v1/coach/clients/${client.id}/${path}`).query({ from: dayAt(-30), to: dayAt(30) }).set('Authorization', coach.auth);

    const list = WorkoutHistoryResponseSchema.parse((await coachGet('workout-logs', s.client).expect(200)).body);
    expect(list.items.map((item) => item.date)).toEqual([dayAt(3), dayAt(2), dayAt(1)]);
    const series = StrengthSeriesResponseSchema.parse((await coachGet('progress/strength', s.client).expect(200)).body);
    expect(exerciseNamed(series.exercises, 'Присед')?.best.oneRepMaxKg).toBe(122.5);

    const stranger = await signIn(app, 'coach');
    await coachGet('workout-logs', s.client, stranger).expect(404);
    await coachGet('progress/strength', s.client, stranger).expect(404);
  });

  it('shows last time per exercise on a new workout, by name, newest first, also to the coach', async () => {
    const s = await setup();
    await trainThreeDays(s);
    const open = await train(s, s.client, 4, [], { complete: false });

    const log = WorkoutLogSchema.parse((await readLog(s.client, open).expect(200)).body);
    const keyOf = (index: number) => log.workout.exercises[index]?.key;
    expect(log.previous).toEqual([
      { exerciseKey: keyOf(SQUAT), date: dayAt(3), sets: [{ reps: 5, weightKg: 105 }, { reps: 12, weightKg: 200 }] },
      { exerciseKey: keyOf(BENCH_LOWERCASE_SPACED), date: dayAt(3), sets: [{ reps: 5, weightKg: 50 }] },
      { exerciseKey: keyOf(BENCH), date: dayAt(3), sets: [{ reps: 5, weightKg: 50 }] },
      { exerciseKey: keyOf(DEADLIFT), date: dayAt(3), sets: [{ reps: 10, weightKg: null }] },
    ]);
    const coachView = await api().get(`/v1/coach/clients/${s.client.id}/workout-logs/${open}`).set('Authorization', s.coach.auth).expect(200);
    expect(WorkoutLogSchema.parse(coachView.body).previous).toEqual(log.previous);
  });

  it('leaves a workout that is still in progress out of the strength series, even when it would be a record', async () => {
    const s = await setup();
    await trainThreeDays(s);
    await train(s, s.client, 4, [{ exercise: SQUAT, reps: 1, weightKg: 300 }], { complete: false });

    const series = StrengthSeriesResponseSchema.parse((await strength(s.client, dayAt(-30), dayAt(30)).expect(200)).body);
    expect(exerciseNamed(series.exercises, 'Присед')?.points.map((point) => point.date)).not.toContain(dayAt(4));
    expect(exerciseNamed(series.exercises, 'Присед')?.best.oneRepMaxKg).toBe(122.5);
  });

  it.each([
    ['from after to', dayAt(2), dayAt(1)],
    ['a range longer than 366 days', dayAt(-366), dayAt(0)],
  ])('refuses %s on both routes', async (_label, from, to) => {
    const s = await setup();
    for (const res of [await history(s.client, from, to), await strength(s.client, from, to)]) {
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    }
  });

  it('accepts a range of exactly 366 days', async () => {
    const s = await setup();
    await history(s.client, dayAt(-365), dayAt(0)).expect(200);
    await strength(s.client, dayAt(-365), dayAt(0)).expect(200);
  });
});
