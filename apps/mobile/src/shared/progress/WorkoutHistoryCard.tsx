import { Card, ListRow, Text } from '@noexcuse/ui';
import type { WorkoutHistoryItem } from '@noexcuse/contracts';
import { formatDayMonth } from '../format/calendar-format';
import { formatNumber } from '../format/number';
import { t } from '../i18n';

interface WorkoutHistoryCardProps {
  // Newest first, as the API returns them.
  readonly items: readonly WorkoutHistoryItem[];
  // Opens one workout (the coach's plan-vs-fact screen); without it the rows are not pressable.
  readonly onOpen?: (logId: string) => void;
}

// Completed workouts of the last year (prototype c-progress «История»).
export function WorkoutHistoryCard({ items, onOpen }: WorkoutHistoryCardProps) {
  return (
    <Card>
      <Text variant="heading">{t('records.historyTitle')}</Text>
      {items.length === 0 ? <Text tone="muted">{t('records.historyEmpty')}</Text> : null}
      {items.map((item, index) => (
        <ListRow
          key={item.id}
          title={item.title}
          subtitle={historySubtitle(item)}
          trailing={<Text variant="caption">{t('workout.kg', { value: formatNumber(item.volumeKg) })}</Text>}
          divided={index > 0}
          onPress={onOpen === undefined ? undefined : () => onOpen(item.id)}
        />
      ))}
    </Card>
  );
}

const historySubtitle = (item: WorkoutHistoryItem): string =>
  [
    formatDayMonth(item.date),
    t('records.setsCount', { count: String(item.sets) }),
    item.rpe === null ? null : t('records.rpe', { value: String(item.rpe) }),
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
