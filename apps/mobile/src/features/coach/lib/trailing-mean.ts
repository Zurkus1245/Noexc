import { MS_PER_DAY } from '@noexcuse/contracts';
import type { ChartPoint } from '@noexcuse/ui';

export const TREND_WINDOW_DAYS = 7;

// Each point becomes the mean of the points within the window ending on it (calendar days, itself included).
// Order-independent; with one weigh-in per day this is the classic 7-day moving average that smooths daily noise.
export function trailingMean(points: readonly ChartPoint[], windowDays: number = TREND_WINDOW_DAYS): ChartPoint[] {
  const spanMs = (windowDays - 1) * MS_PER_DAY;
  return points.map((point) => {
    const inWindow = points.filter((candidate) => candidate.t >= point.t - spanMs && candidate.t <= point.t);
    const sum = inWindow.reduce((total, candidate) => total + candidate.value, 0);
    return { t: point.t, value: sum / inWindow.length };
  });
}
