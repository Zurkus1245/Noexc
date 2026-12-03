import { Segmented } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import type { Period } from '../lib/periods';

interface PeriodControlProps {
  readonly value: Period;
  readonly onChange: (period: Period) => void;
}

// The period of a progress chart; the weight and strength charts share the same three choices.
export function PeriodControl({ value, onChange }: PeriodControlProps) {
  return (
    <Segmented<Period>
      options={[
        { value: '4w', label: t('progress.periodFourWeeks') },
        { value: '3m', label: t('progress.periodThreeMonths') },
        { value: 'all', label: t('progress.periodAll') },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
