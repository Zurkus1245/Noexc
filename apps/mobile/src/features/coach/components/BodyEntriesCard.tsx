import { StyleSheet, View } from 'react-native';
import { Card, Kpi, Text, spacing } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { addDays, bodyDeltas } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { BodyEntryRow } from '../../../shared/components/BodyEntryRow';
import { WeightChart } from '../../../shared/components/WeightChart';
import { t } from '../../../shared/i18n';
import { useCoachCalendar } from '../hooks/useCoachCalendar';
import { useCoachBody } from '../hooks/useCoachActions';
import { adherencePercent } from '../lib/adherence';

const ADHERENCE_WINDOW_DAYS = 7;

interface BodyEntriesCardProps {
  readonly clientId: string;
  readonly today: LocalDate;
}

// Read-only for the coach (FR-PROG-003): there is no edit or delete here, and none on the server.
export function BodyEntriesCard({ clientId, today }: BodyEntriesCardProps) {
  const body = useCoachBody(clientId);
  const week = useCoachCalendar(clientId, { from: addDays(today, 1 - ADHERENCE_WINDOW_DAYS), to: today });

  if (blockingError(body) !== null) return <ApiErrorBanner error={body.error} onRetry={() => void body.refetch()} />;
  if (blockingError(week) !== null) return <ApiErrorBanner error={week.error} onRetry={() => void week.refetch()} />;
  if (body.data === undefined) return null;

  const adherence = week.data === undefined ? null : adherencePercent(week.data.items);
  const deltas = bodyDeltas(body.data.items);
  return (
    <Card>
      <Text variant="heading">{t('progress.coachTitle')}</Text>
      <WeightChart entries={body.data.items} />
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
