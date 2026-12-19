import { describe, expect, it } from 'vitest';
import type { Workout } from '@noexcuse/contracts';
import { todayInTimeZone } from './calendar';
import { judgeFactTime, dayStatus, isLogDone, lastClosedDate, plannedSetCount, streakOf, summarizeLog, weeklyAdherence } from './workout-log';

const uuid = (n: number) => `123e4567-e89b-42d3-a456-${String(n).padStart(12, '0')}`;
const exercise = (key: string, sets: number) => ({
  key, name: 'Squat', sets, repsMin: 5, repsMax: 8, weightKg: 60, restSec: 90, note: null,
});
const workout: Workout = { key: uuid(1), title: 'Day A', exercises: [exercise(uuid(2), 2), exercise(uuid(3), 1)] };
const set = (exerciseKey: string, setIndex: number, reps = 8, weightKg: number | null = 60) => ({
  exerciseKey, setIndex, reps, weightKg,
});
const allSets = [set(uuid(2), 1), set(uuid(2), 2), set(uuid(3), 1)];

describe('summarizeLog', () => {
  it('counts planned sets, logged sets and volume; null weight is zero load', () => {
    expect(plannedSetCount(workout)).toBe(3);
    expect(summarizeLog(workout, [set(uuid(2), 1, 8, 62.5), set(uuid(3), 1, 10, null)])).toEqual({
      totalSets: 2, plannedSets: 3, volumeKg: 500,
    });
  });
});

describe('isLogDone', () => {
  it('is true when every planned set is logged, extra sets allowed', () => {
    expect(isLogDone(workout, allSets)).toBe(true);
    expect(isLogDone(workout, [...allSets, set(uuid(3), 2)])).toBe(true);
  });

  it('is false when a planned set is missing even if the count matches', () => {
    expect(isLogDone(workout, [set(uuid(2), 1), set(uuid(2), 3), set(uuid(3), 1)])).toBe(false);
  });
});

describe('dayStatus', () => {
  const base = { date: '2026-12-01', today: '2026-12-02', paused: false };
  const completed = { status: 'completed' as const, done: true, setCount: 3 };

  it.each([
    ['done', { ...base, log: completed }, 'done'],
    ['completed but not all planned sets', { ...base, log: { ...completed, done: false, setCount: 1 } }, 'partial'],
    ['in progress today', { ...base, today: base.date, log: { status: 'in_progress' as const, done: false, setCount: 1 } }, 'partial'],
    ['started without sets, day over', { ...base, log: { status: 'in_progress' as const, done: false, setCount: 0 } }, 'missed'],
    ['no log, day not over', { ...base, today: base.date, log: null }, 'not_marked'],
    ['no log, future day', { ...base, today: '2026-11-30', log: null }, 'not_marked'],
    ['no log, day over', { ...base, log: null }, 'missed'],
    ['no log, paused', { ...base, paused: true, log: null }, 'paused'],
  ] as const)('%s', (_label, input, expected) => {
    expect(dayStatus(input)).toBe(expected);
  });

  it('judges the day by the client zone: 23:50 in Moscow is still the same day', () => {
    const today = todayInTimeZone('Europe/Moscow', new Date('2026-12-01T20:50:00Z'));
    expect(dayStatus({ date: '2026-12-01', today, paused: false, log: null })).toBe('not_marked');
  });

  it('a UTC+14 client is already a day ahead', () => {
    const today = todayInTimeZone('Pacific/Kiritimati', new Date('2026-12-01T10:30:00Z'));
    expect(dayStatus({ date: '2026-12-01', today, paused: false, log: null })).toBe('missed');
  });
});

describe('weeklyAdherence', () => {
  it('counts done over finished days, leaving out paused and open days', () => {
    expect(weeklyAdherence(['done', 'done', 'done', 'done', 'missed', 'paused', 'not_marked'])).toBe(80);
    expect(weeklyAdherence(['done', 'partial', 'missed'])).toBe(33);
  });

  it('returns null when no finished day exists', () => {
    expect(weeklyAdherence([])).toBeNull();
    expect(weeklyAdherence(['not_marked', 'paused', 'unknown'])).toBeNull();
  });
});

describe('streakOf', () => {
  it('counts every completed workout when nothing was missed', () => {
    expect(streakOf(['2026-11-16', '2026-11-18'], [])).toBe(2);
  });

  it('counts only workouts after the last missed day, whatever the order of the input', () => {
    expect(streakOf(['2026-11-20', '2026-11-12', '2026-11-23'], ['2026-11-18', '2026-11-13'])).toBe(2);
  });

  it('is broken by a missed workout of the same day', () => {
    expect(streakOf(['2026-11-18'], ['2026-11-18'])).toBe(0);
  });

  it('is zero without completed workouts', () => {
    expect(streakOf([], [])).toBe(0);
  });
});

describe('judgeFactTime', () => {
  // 00:30 on 5 December in Moscow (UTC+3).
  const now = new Date('2026-12-04T21:30:00.000Z');
  const judge = (reportedAt: string | null, date: string) =>
    judgeFactTime({ reportedAt: reportedAt === null ? null : new Date(reportedAt), now, date, timeZone: 'Europe/Moscow' });

  it('takes a fact without a time as happening now, on the current day only', () => {
    expect(judge(null, '2026-12-05')).toEqual({ status: 'accepted', at: now });
    expect(judge(null, '2026-12-04')).toEqual({ status: 'other_day' });
  });

  it('judges the day of a late fact in the zone of the client', () => {
    expect(judge('2026-12-04T20:59:00.000Z', '2026-12-04')).toEqual({ status: 'accepted', at: new Date('2026-12-04T20:59:00.000Z') });
    expect(judge('2026-12-04T21:00:00.000Z', '2026-12-04')).toEqual({ status: 'other_day' });
  });

  it('accepts exactly 72 hours and nothing older', () => {
    expect(judge('2026-12-01T21:30:00.000Z', '2026-12-02').status).toBe('accepted');
    expect(judge('2026-12-01T21:29:59.999Z', '2026-12-02')).toEqual({ status: 'too_late' });
  });

  it('reads a clock a few minutes fast as now and refuses a later time', () => {
    expect(judge('2026-12-04T21:35:00.000Z', '2026-12-05')).toEqual({ status: 'accepted', at: now });
    expect(judge('2026-12-04T21:35:00.001Z', '2026-12-05')).toEqual({ status: 'in_future' });
  });
});

describe('lastClosedDate', () => {
  it.each(['Pacific/Kiritimati', 'Europe/Moscow', 'Etc/GMT+12'])('names only days that take no more facts in %s', (timeZone) => {
    const now = new Date('2026-12-23T12:00:00.000Z');
    const closed = lastClosedDate(now);
    expect(closed).toBe('2026-12-19');
    const hours = Array.from({ length: 73 }, (_, hour) => new Date(now.getTime() - hour * 60 * 60 * 1000));
    expect(hours.some((reportedAt) => judgeFactTime({ reportedAt, now, date: closed, timeZone }).status === 'accepted')).toBe(false);
  });
});
