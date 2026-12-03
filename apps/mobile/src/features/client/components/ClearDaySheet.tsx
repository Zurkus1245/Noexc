import { Button, Sheet, Text } from '@noexcuse/ui';
import type { CalendarEntry } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useDeleteOwnEntry } from '../hooks/useOwnSchedule';
import { dayTitle } from '../lib/own-week';

interface ClearDaySheetProps {
  readonly entry: CalendarEntry;
  readonly onClose: () => void;
}

// Confirms the removal of an own workout; the sheet stays open while the request runs or after it fails.
export function ClearDaySheet({ entry, onClose }: ClearDaySheetProps) {
  const remove = useDeleteOwnEntry();
  return (
    <Sheet visible title={t('ownWeek.removeTitle')} onClose={onClose}>
      <Text tone="muted">{t('ownWeek.removeBody', { day: dayTitle(entry.date) })}</Text>
      {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
      <Button
        variant="danger"
        label={t('ownWeek.remove')}
        loading={remove.isPending}
        onPress={() => remove.mutate(entry.id, { onSuccess: onClose })}
      />
      <Button variant="ghost" label={t('common.cancel')} disabled={remove.isPending} onPress={onClose} />
    </Sheet>
  );
}
