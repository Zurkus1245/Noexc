import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../tokens';

export interface ProgBarProps {
  readonly step: number;
  readonly total: number;
  readonly accessibilityLabel: string;
}

const SEGMENT_HEIGHT = 4;

// Onboarding progress (prototype "progBar"): one segment per step, completed ones filled.
export function ProgBar({ step, total, accessibilityLabel }: ProgBarProps) {
  return (
    <View
      style={styles.row}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={[styles.segment, { backgroundColor: index < step ? colors.text : colors.divider }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', gap: spacing.xs },
  segment: { flex: 1, height: SEGMENT_HEIGHT, borderRadius: radii.full },
});
