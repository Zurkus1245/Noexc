import type { CalendarEntry } from '@noexcuse/contracts';
import type { ProgramTemplate } from '@noexcuse/domain';
import {
  canMoveCoachEntryToToday,
  canMoveToToday,
  buildableDay,
  canOpenMenu,
  canStartEarly,
  createEntryIds,
  loggedDates,
  nextTrainingDay,
  pickDate,
  scheduleRequest,
} from './own-week';

const TODAY = '2026-11-18'; // Wednesday
const WEEK_START = '2026-11-16';
const USER = '11111111-1111-4111-8111-111111111111';
const WORKOUT_A = '44444444-4444-4444-8444-444444444441';
const WORKOUT_B = '44444444-4444-4444-8444-444444444442';

const entry = (overrides: Partial<CalendarEntry>): CalendarEntry =>
  ({
    id: '33333333-3333-4333-8333-333333333333',
    linkId: null,
    clientId: USER,
    coachId: null,
    date: TODAY,
    workoutKey: WORKOUT_A,
    blockTitle: null,
    workout: null,
    dayStatus: 'not_marked',
    log: null,
    ...overrides,
  }) as CalendarEntry;

const template = {
  id: 'ppl',
  name: 'Push / Pull',
  kind: 'split',
  level: 'mid',
  daysPerWeek: 2,
  source: 'src',
  summary: 'why',
  workouts: [
    { key: WORKOUT_A, title: 'Push A', exercises: [] },
    { key: WORKOUT_B, title: 'Pull A', exercises: [] },
  ],
} as unknown as ProgramTemplate;

describe('own week helpers', () => {
  it('picks the selected day, or today when the selected day is past', () => {
    expect(pickDate('2026-11-20', TODAY)).toBe('2026-11-20');
    expect(pickDate('2026-11-16', TODAY)).toBe(TODAY);
  });

  it('builds for the first day the server accepts: not past, not logged, not beyond next week', () => {
    const days = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19'];
    expect(buildableDay(days, TODAY, new Set())).toBe(TODAY);
    expect(buildableDay(days, TODAY, new Set([TODAY]))).toBe('2026-11-19');
    expect(buildableDay(['2026-11-09', '2026-11-10'], TODAY, new Set())).toBeNull();
    expect(buildableDay(['2026-11-23'], TODAY, new Set())).toBe('2026-11-23');
    expect(buildableDay(['2026-11-30'], TODAY, new Set())).toBeNull();
  });

  it('finds the next training day after a date within the week', () => {
    const days = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'];
    // Monday, Wednesday and Friday are training days (ISO 1, 3, 5).
    expect(nextTrainingDay('2026-11-17', days, [1, 3, 5])).toBe('2026-11-18');
    expect(nextTrainingDay('2026-11-20', days, [1, 3, 5])).toBeNull();
  });

  it('collects the dates of own entries with a log', () => {
    const logged = entry({ date: '2026-11-17', log: { id: 'log', status: 'completed' } as never });
    const coachLogged = entry({ date: '2026-11-19', linkId: USER, log: { id: 'x', status: 'completed' } as never });
    expect([...loggedDates([logged, coachLogged, entry({ date: '2026-11-18' })])]).toEqual(['2026-11-17']);
  });

  it('opens the menu only on own unlogged entries from today on', () => {
    expect(canOpenMenu(entry({}), TODAY)).toBe(true);
    expect(canOpenMenu(entry({ date: '2026-11-17' }), TODAY)).toBe(false);
    expect(canOpenMenu(entry({ linkId: USER, coachId: USER }), TODAY)).toBe(false);
    expect(canOpenMenu(entry({ log: { id: 'log', status: 'in_progress' } as never }), TODAY)).toBe(false);
  });

  it('moves a missed own entry of this week to today only when today is free', () => {
    const missed = entry({ date: '2026-11-17', dayStatus: 'missed' });
    expect(canMoveToToday(missed, TODAY, WEEK_START, false)).toBe(true);
    expect(canMoveToToday(missed, TODAY, WEEK_START, true)).toBe(false);
    expect(canMoveToToday(entry({ date: '2026-11-09', dayStatus: 'missed' }), TODAY, WEEK_START, false)).toBe(false);
    expect(canMoveToToday(entry({ date: '2026-11-17', dayStatus: 'done' }), TODAY, WEEK_START, false)).toBe(false);
  });

  it('moves a missed coach entry of this week to today, never an own one or one from last week', () => {
    const coached = { linkId: USER, coachId: USER, dayStatus: 'missed' as const };
    expect(canMoveCoachEntryToToday(entry({ ...coached, date: '2026-11-16' }), TODAY, WEEK_START)).toBe(true);
    expect(canMoveCoachEntryToToday(entry({ ...coached, date: '2026-11-09' }), TODAY, WEEK_START)).toBe(false);
    expect(canMoveCoachEntryToToday(entry({ date: '2026-11-17', dayStatus: 'missed' }), TODAY, WEEK_START)).toBe(false);
    expect(canMoveCoachEntryToToday(entry({ ...coached, date: '2026-11-17', dayStatus: 'done' }), TODAY, WEEK_START)).toBe(false);
  });

  it('starts a future own entry early only when today has no own workout', () => {
    const future = entry({ date: '2026-11-20' });
    expect(canStartEarly(future, TODAY, false)).toBe(true);
    expect(canStartEarly(future, TODAY, true)).toBe(false);
    expect(canStartEarly(entry({ date: TODAY }), TODAY, false)).toBe(false);
  });

  it('sends only the workouts the days use, with entry ids kept per date and workout', () => {
    const ids = createEntryIds(() => `id-${Math.random()}`);
    const days = [{ date: '2026-11-18', workoutKey: WORKOUT_B }];
    const first = scheduleRequest(template, days, ids);
    const retry = scheduleRequest(template, days, ids);

    expect(first).toEqual({
      blockTitle: 'Push / Pull',
      workouts: [template.workouts[1]],
      days: [{ entryId: first.days[0]?.entryId, date: '2026-11-18', workoutKey: WORKOUT_B }],
    });
    expect(retry.days[0]?.entryId).toBe(first.days[0]?.entryId);
  });

  it('generates a new entry id for another workout on the same date', () => {
    let counter = 0;
    const ids = createEntryIds(() => `id-${++counter}`);
    expect(ids('2026-11-18', WORKOUT_A)).toBe('id-1');
    expect(ids('2026-11-18', WORKOUT_B)).toBe('id-2');
    expect(ids('2026-11-18', WORKOUT_A)).toBe('id-1');
  });
});
