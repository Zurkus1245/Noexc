import type { StrengthExercise } from '@noexcuse/contracts';
import { isStable, pointsFrom, recordOf, recordsRange, strengthChips, strengthDelta } from './strength';

const point = (date: string, oneRepMaxKg: number) => ({ date, oneRepMaxKg, weightKg: oneRepMaxKg, reps: 1 });
const exercise = (name: string, dates: string[], best = point(dates[0] ?? '2026-01-01', 100)): StrengthExercise => ({
  name,
  points: dates.map((date) => point(date, 100)),
  best,
});

describe('recordsRange', () => {
  it('covers the last 366 days including today', () => {
    expect(recordsRange('2026-11-18')).toEqual({ from: '2025-11-18', to: '2026-11-18' });
  });
});

describe('strengthChips', () => {
  it('shows at most four exercises, the ones with most sessions first', () => {
    const chips = strengthChips([
      exercise('A', ['2026-01-01']),
      exercise('B', ['2026-01-01', '2026-01-02', '2026-01-03']),
      exercise('C', ['2026-01-01', '2026-01-02']),
      exercise('D', []),
      exercise('E', ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']),
    ]);
    expect(chips.map((chip) => chip.name)).toEqual(['E', 'B', 'C', 'A']);
  });
});

describe('pointsFrom and strengthDelta', () => {
  const points = [point('2026-01-01', 100), point('2026-02-01', 104), point('2026-03-01', 103)];

  it('keeps the points from the period start on', () => {
    expect(pointsFrom(points, '2026-02-01')).toHaveLength(2);
    expect(pointsFrom(points, null)).toHaveLength(3);
  });

  it('measures the change from the first to the last point', () => {
    expect(strengthDelta(points)).toBe(3);
    expect(strengthDelta([])).toBe(0);
  });

  it('treats less than one kilo either way as a plateau', () => {
    expect(isStable(0.5)).toBe(true);
    expect(isStable(-0.5)).toBe(true);
    expect(isStable(1)).toBe(false);
    expect(isStable(-2)).toBe(false);
  });
});

describe('recordOf', () => {
  it('finds the best of an exercise by its normalized name', () => {
    const best = point('2026-03-01', 120);
    const exercises = [{ name: 'Жим лёжа', points: [best], best }];
    expect(recordOf(exercises, 'жим  лежа')).toEqual(best);
    expect(recordOf(exercises, 'Присед')).toBeUndefined();
  });
});
