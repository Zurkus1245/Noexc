import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Sheet, Stepper, Text, spacing } from '@noexcuse/ui';
import { BODY_LIMITS, type BodyEntry, type BodyEntryValues, type LocalDate } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { confirm } from '../../../shared/components/confirm';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { useSaveBodyEntry } from '../hooks/useHealthRecords';

const DEFAULT_WEIGHT_KG = 70;
const WEIGHT_STEP_KG = BODY_LIMITS.step;

const tenth = (value: number): number => Math.round(value * 10) / 10;

interface WeightSheetProps {
  readonly visible: boolean;
  readonly today: LocalDate;
  // Today's entry, if any: its other measurements are kept when only the weight changes.
  readonly current: BodyEntry | null;
  readonly latestWeightKg: number | null;
  readonly onClose: () => void;
}

export function WeightSheet({ visible, today, current, latestWeightKg, onClose }: WeightSheetProps) {
  return (
    <Sheet visible={visible} title={t('progress.recordWeight')} onClose={onClose}>
      <WeightBody today={today} current={current} latestWeightKg={latestWeightKg} onSaved={onClose} />
    </Sheet>
  );
}

interface WeightBodyProps {
  readonly today: LocalDate;
  readonly current: BodyEntry | null;
  readonly latestWeightKg: number | null;
  readonly onSaved: () => void;
}

// Mounted only while the sheet is open, so it starts from the stored weight each time.
function WeightBody({ today, current, latestWeightKg, onSaved }: WeightBodyProps) {
  const [weight, setWeight] = useState(current?.weightKg ?? latestWeightKg ?? DEFAULT_WEIGHT_KG);
  const save = useSaveBodyEntry();

  const adjust = (delta: number) => {
    const next = tenth(weight + delta);
    if (next < BODY_LIMITS.weightKgMin || next > BODY_LIMITS.weightKgMax) return;
    setWeight(next);
  };

  const submit = async () => {
    const replaces = current !== null && current.weightKg !== null;
    if (
      replaces &&
      !(await confirm({
        title: 'progress.replaceTitle',
        body: t('progress.replaceBody', { date: today }),
        confirm: 'progress.replace',
      }))
    ) {
      return;
    }
    const values: BodyEntryValues = {
      weightKg: weight,
      waistCm: current?.waistCm ?? null,
      chestCm: current?.chestCm ?? null,
      hipsCm: current?.hipsCm ?? null,
      bicepsCm: current?.bicepsCm ?? null,
    };
    save.mutate({ date: today, values }, { onSuccess: onSaved });
  };

  return (
    <>
      <View style={styles.center}>
        <Stepper
          value={formatNumber(weight, 1)}
          unit={t('progress.weightUnit')}
          decrementLabel={t('progress.weightLess')}
          incrementLabel={t('progress.weightMore')}
          onDecrement={() => adjust(-WEIGHT_STEP_KG)}
          onIncrement={() => adjust(WEIGHT_STEP_KG)}
        />
      </View>
      <Text tone="muted">{t('progress.weightHint')}</Text>
      {save.isError ? <ApiErrorBanner error={save.error} /> : null}
      <Button label={t('common.save')} loading={save.isPending} onPress={() => void submit()} />
    </>
  );
}

const styles = StyleSheet.create({
  // The prototype centres the stepper; the button below spans the sheet.
  center: { alignItems: 'center', paddingVertical: spacing.sm },
});
