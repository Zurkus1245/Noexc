import type { CalendarEntry } from '@noexcuse/contracts';
import { dayMark, groupByDate, toWeekDays, weekProgress } from './week-strip';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'ru' }],
  getCalendars: () => [{ timeZone: 'Europe/Moscow' }],
}));

const entry = (date: string, dayStatus: CalendarEntry['dayStatus']) => ({ id: `${date}-${dayStatus}`, date, dayStatus }) as CalendarEntry;

describe('week strip', () => {
  it('marks a day done once any workout is done, missed when one was skipped, planned when scheduled, none otherwise', () => {
    expect(dayMark([entry('2026-12-01', 'missed'), entry('2026-12-01', 'done')])).toBe('done');
    expect(dayMark([entry('2026-12-01', 'missed')])).toBe('missed');
    expect(dayMark([entry('2026-12-01', 'not_marked')])).toBe('planned');
    expect(dayMark([])).toBe('none');
  });

  it('builds seven labelled days with today flagged and a capitalised weekday', () => {
    const days = ['2026-11-30', '2026-12-01'];
    const byDate = groupByDate([entry('2026-12-01', 'done')]);
    const [monday, tuesday] = toWeekDays(days, byDate, '2026-12-01');
    expect(monday).toMatchObject({ key: '2026-11-30', weekday: 'Пн', day: '30', mark: 'none', isToday: false });
    expect(tuesday).toMatchObject({ key: '2026-12-01', weekday: 'Вт', day: '1', mark: 'done', isToday: true });
    expect(tuesday?.accessibilityLabel).toContain('тренировка сделана');
  });

  it('labels a missed day for screen readers', () => {
    const [day] = toWeekDays(['2026-12-01'], groupByDate([entry('2026-12-01', 'missed')]), '2026-12-02');
    expect(day?.mark).toBe('missed');
    expect(day?.accessibilityLabel).toContain('тренировка пропущена');
  });

  // Regression: a workout closed after some of its sets read as "planned" on the strip.
  it('marks a partly done day as partial, below done and above missed, and does not count it as done', () => {
    expect(dayMark([entry('2026-12-01', 'partial')])).toBe('partial');
    expect(dayMark([entry('2026-12-01', 'partial'), entry('2026-12-01', 'done')])).toBe('done');
    expect(dayMark([entry('2026-12-01', 'missed'), entry('2026-12-01', 'partial')])).toBe('partial');
    const [day] = toWeekDays(['2026-12-01'], groupByDate([entry('2026-12-01', 'partial')]), '2026-12-01');
    expect(day?.accessibilityLabel).toContain('тренировка сделана частично');
    expect(weekProgress([entry('2026-12-01', 'partial')])).toEqual({ done: 0, total: 1 });
  });

  it('counts done workouts against scheduled ones', () => {
    expect(weekProgress([entry('2026-12-01', 'done'), entry('2026-12-03', 'not_marked')])).toEqual({ done: 1, total: 2 });
  });
});
