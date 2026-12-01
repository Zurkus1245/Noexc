import { describe, expect, it } from 'vitest';
import { trailingMean } from './trend';

const DAY = 86_400_000;

describe('trailingMean', () => {
  it('averages the points inside the trailing window, inclusive of the point itself', () => {
    const points = [
      { t: 0, value: 80 },
      { t: DAY, value: 82 },
      { t: 2 * DAY, value: 84 },
    ];

    expect(trailingMean(points, 7 * DAY)).toEqual([
      { t: 0, value: 80 },
      { t: DAY, value: 81 },
      { t: 2 * DAY, value: 82 },
    ]);
  });

  it('drops points that fall out of the window; the window start is excluded', () => {
    const points = [
      { t: 0, value: 100 },
      { t: 7 * DAY, value: 80 },
      { t: 8 * DAY, value: 90 },
    ];

    const trend = trailingMean(points, 7 * DAY);

    expect(trend[1]?.value).toBe(80);
    expect(trend[2]?.value).toBe(85);
  });

  it('returns an empty list for no points', () => {
    expect(trailingMean([], 7 * DAY)).toEqual([]);
  });
});
