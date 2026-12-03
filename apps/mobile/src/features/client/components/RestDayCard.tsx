import { Button, Card, Text } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { weekdayName } from '../lib/own-week';

interface RestDayCardProps {
  // The next training day of the week; null when there is none left.
  readonly nextDay: LocalDate | null;
  // Absent for past days: a workout cannot be added to a day that is gone.
  readonly onAdd: (() => void) | null;
}

export function RestDayCard({ nextDay, onAdd }: RestDayCardProps) {
  return (
    <Card>
      <Text variant="heading">{t('ownWeek.restDay')}</Text>
      <Text tone="muted">{nextDay === null ? t('ownWeek.restHint') : t('ownWeek.nextDay', { day: weekdayName(nextDay) })}</Text>
      {onAdd === null ? null : <Button variant="ghost" label={t('ownWeek.addToDay')} onPress={onAdd} />}
    </Card>
  );
}
