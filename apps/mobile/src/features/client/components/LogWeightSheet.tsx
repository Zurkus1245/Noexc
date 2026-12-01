import { useState } from 'react';
import { Button, Sheet, Stepper, Text } from '@noexcuse/ui';
import { BodyEntryValuesSchema, type BodyEntry, type LocalDate } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { useSaveBodyEntry } from '../hooks/useHealthRecords';
import { weightBodyValues } from '../lib/body-form';

const WEIGHT_STEP_KG = 0.1;
const DEFAULT_WEIGHT_KG = 70;
const TENTHS = 10;

interface LogWeightSheetProps {
  readonly today: LocalDate;
  // The latest recorded weight starts the stepper; a new user starts at a typical value.
  readonly latestKg: number | null;
  readonly existing: BodyEntry | undefined;
  readonly onClose: () => void;
}

// Records today's body weight. Mounted only while open, so each opening starts from the latest weight.
export function LogWeightSheet({ today, latestKg, existing, onClose }: LogWeightSheetProps) {
  const save = useSaveBodyEntry();
  const [weightKg, setWeightKg] = useState(latestKg ?? DEFAULT_WEIGHT_KG);
  const step = (delta: number) => setWeightKg((current) => Math.round((current + delta) * TENTHS) / TENTHS);
  // The contract decides validity (range, at least one measurement); an invalid value disables saving.
  const values = BodyEntryValuesSchema.safeParse(weightBodyValues(existing, weightKg));

  const submit = () => {
    if (!values.success) return;
    save.mutate({ date: today, values: values.data }, { onSuccess: onClose });
  };

  return (
    <Sheet visible title={t('clientToday.weightSheet')} onClose={onClose}>
      <Stepper
        value={formatNumber(weightKg)}
        unit={t('clientToday.kg')}
        onDecrement={() => step(-WEIGHT_STEP_KG)}
        onIncrement={() => step(WEIGHT_STEP_KG)}
        decrementLabel={t('clientToday.weightLess')}
        incrementLabel={t('clientToday.weightMore')}
        disabled={save.isPending}
      />
      <Text variant="caption" tone="muted">
        {t('clientToday.weightHint')}
      </Text>
      {save.isError ? <ApiErrorBanner error={save.error} /> : null}
      <Button label={t('common.save')} loading={save.isPending} disabled={!values.success} onPress={submit} />
    </Sheet>
  );
}
