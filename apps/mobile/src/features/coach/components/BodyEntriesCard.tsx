import { StyleSheet, View } from 'react-native';
import { Card, Kpi, LineChart, Text, spacing } from '@noexcuse/ui';
import { localDateToUtcMs, type LocalDate } from '@noexcuse/contracts';
import { addDays, bodyDeltas } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { BodyEntryRow } from '../../../shared/components/BodyEntryRow';
import { formatNumber } from '../../../shared/format/number';
import { currentLocale, t } from '../../../shared/i18n';
import { useCoachCalendar } from '../hooks/useCoachCalendar';
import { useCoachBody } from '../hooks/useCoachActions';
import { adherencePercent } from '../lib/adherence';
import { TREND_WINDOW_DAYS, trailingMean } from '../lib/trailing-mean';

const ADHERENCE_WINDOW_DAYS = 7;

interface BodyEntriesCardProps {
  readonly clientId: string;
  readonly today: LocalDate;
}

// Read-only for the coach (FR-PROG-003): there is no edit or delete here, and none on the server.
export function BodyEntriesCard({ clientId, today }: BodyEntriesCardProps) {
  const body = useCoachBody(clientId);
  const week = useCoachCalendar(clientId, { from: addDays(today, 1 - ADHERENCE_WINDOW_DAYS), to: today });

  if (body.isError) return <ApiErrorBanner error={body.error} onRetry={() => void body.refetch()} />;
  if (week.isError) return <ApiErrorBanner error={week.error} onRetry={() => void week.refetch()} />;
  if (body.data === undefined) return null;

  // Entries arrive newest first; the chart needs time order.
  const weights = body.data.items
    .flatMap((entry) => (entry.weightKg === null ? [] : [{ t: localDateToUtcMs(entry.date), value: entry.weightKg }]))
    .reverse();
  const adherence = week.data === undefined ? null : adherencePercent(week.data.items);
  const deltas = bodyDeltas(body.data.items);
  return (
    <Card>
      <Text variant="heading">{t('progress.coachTitle')}</Text>
      {weights.length === 0 ? null : (
        <LineChart
          points={weights}
          trend={trailingMean(weights)}
          caption={t('coach.weightTrend', { days: String(TREND_WINDOW_DAYS) })}
          formatValue={(value) => t('workout.kg', { value: formatNumber(value) })}
          formatDate={(time) => new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(time)}
          accessibilityLabel={t('progress.weight')}
        />
      )}
      <View style={styles.row}>
        <Kpi label={t('coach.adherence')} value={adherence === null ? '—' : t('coach.percent', { value: String(adherence) })} />
      </View>
      <Text variant="caption" tone="muted">
        {t('coach.adherenceHint', { days: String(ADHERENCE_WINDOW_DAYS) })}
      </Text>
      {body.data.items.length === 0 ? <Text tone="muted">{t('progress.empty')}</Text> : null}
      {body.data.items.map((entry, index) => {
        const entryDeltas = deltas[index];
        return entryDeltas === undefined ? null : <BodyEntryRow key={entry.date} entry={entry} deltas={entryDeltas} />;
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
});
