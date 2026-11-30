import { Text } from '@noexcuse/ui';
import type { DayStatus } from '@noexcuse/contracts';
import { t } from '../i18n';

interface DayStatusTextProps {
  readonly status: DayStatus;
}

// Neutral wording for every status, including a miss (BR-SAFETY-002): no warning tone, no counters.
export function DayStatusText({ status }: DayStatusTextProps) {
  return (
    <Text variant="caption" tone={status === 'done' ? 'default' : 'muted'}>
      {t(`dayStatus.${status}`)}
    </Text>
  );
}
