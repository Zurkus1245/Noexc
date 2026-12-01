import { LineChart } from '@noexcuse/ui';
import { MS_PER_DAY, localDateToUtcMs, utcMsToLocalDate, type BodyEntry } from '@noexcuse/contracts';
import { trailingMean, type TimedValue } from '@noexcuse/domain';
import { formatShortDate } from '../format/calendar-format';
import { formatNumber } from '../format/number';
import { t } from '../i18n';

// Prototype c-progress: body weight in a neutral role, trend only — a 7-day trailing mean over pale raw points.
export const WEIGHT_TREND_DAYS = 7;

interface WeightChartProps {
  // Newest first, as the body API returns them.
  readonly entries: readonly BodyEntry[];
  // Start of the visible period; the mean still uses every loaded weight, so a period never shortens the window.
  readonly fromMs?: number;
}

// Shared by the client's Progress tab and the coach's client card.
export function WeightChart({ entries, fromMs = Number.NEGATIVE_INFINITY }: WeightChartProps) {
  const raw: TimedValue[] = entries
    .flatMap((entry) => (entry.weightKg === null ? [] : [{ t: localDateToUtcMs(entry.date), value: entry.weightKg }]))
    .reverse();
  const visible = (point: TimedValue) => point.t >= fromMs;
  const points = raw.filter(visible);
  if (points.length === 0) return null;
  return (
    <LineChart
      points={points}
      trend={trailingMean(raw, WEIGHT_TREND_DAYS * MS_PER_DAY).filter(visible)}
      caption={t('progress.weightCaption')}
      formatValue={(value) => formatNumber(value)}
      formatDate={(ms) => formatShortDate(utcMsToLocalDate(ms), { day: 'numeric', month: 'short' })}
      accessibilityLabel={t('progress.chartLabel')}
    />
  );
}
