import { StyleSheet, View } from 'react-native';
import { Text, spacing } from '@noexcuse/ui';
import { BODY_MEASUREMENTS, type BodyEntry, type BodyMeasurement } from '@noexcuse/contracts';
import type { BodyDeltas } from '@noexcuse/domain';
import { formatNumber } from '../format/number';
import { t, type MessageKey } from '../i18n';

export const MEASUREMENT_LABELS: Record<BodyMeasurement, MessageKey> = {
  weightKg: 'progress.weight',
  waistCm: 'progress.waist',
  chestCm: 'progress.chest',
  hipsCm: 'progress.hips',
  bicepsCm: 'progress.biceps',
};

interface BodyEntryRowProps {
  readonly entry: BodyEntry;
  readonly deltas: BodyDeltas;
}

// One dated entry with each present measurement and its change to the previous entry; neutral wording only.
export function BodyEntryRow({ entry, deltas }: BodyEntryRowProps) {
  return (
    <View style={styles.row}>
      <Text variant="label">{entry.date}</Text>
      {BODY_MEASUREMENTS.flatMap((key) => {
        const value = entry[key];
        if (value === null) return [];
        const delta = deltas[key];
        const change = delta === null || delta === 0 ? '' : ` · ${t('progress.delta', { value: delta > 0 ? `+${formatNumber(delta)}` : formatNumber(delta) })}`;
        return [<Text key={key}>{`${t(MEASUREMENT_LABELS[key])}: ${formatNumber(value)}${change}`}</Text>];
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs, paddingTop: spacing.sm },
});
