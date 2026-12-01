import { MS_PER_DAY } from '@noexcuse/contracts';
import { trailingMean } from './trailing-mean';

const day = (n: number) => n * MS_PER_DAY;

describe('trailingMean', () => {
  it('returns an empty list for no points', () => {
    expect(trailingMean([])).toEqual([]);
  });

  it('averages each point with the earlier points inside the 7-day window', () => {
    const points = [
      { t: day(0), value: 80 },
      { t: day(1), value: 82 },
      { t: day(2), value: 84 },
    ];
    expect(trailingMean(points).map((point) => point.value)).toEqual([80, 81, 82]);
  });

  it('drops points older than the window', () => {
    const points = [
      { t: day(0), value: 100 },
      { t: day(7), value: 80 },
    ];
    expect(trailingMean(points).map((point) => point.value)).toEqual([100, 80]);
  });

  it('keeps the time of every point', () => {
    expect(trailingMean([{ t: day(3), value: 70 }])).toEqual([{ t: day(3), value: 70 }]);
  });
});
