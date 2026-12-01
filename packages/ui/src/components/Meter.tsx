import { StyleSheet, View } from 'react-native';
import { colors, radii } from '../tokens';

export interface MeterProps {
  // Share of the bar to fill, 0..1; values outside are clamped (eating past the target fills the bar, no more).
  readonly value: number;
  readonly tone?: 'default' | 'info';
  readonly accessibilityLabel: string;
}

const HEIGHT = 8;
const FULL = 1;

export function Meter({ value, tone = 'default', accessibilityLabel }: MeterProps) {
  const share = Math.min(FULL, Math.max(0, value));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
    >
      <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: tone === 'info' ? colors.info : colors.primary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: radii.full, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: HEIGHT, borderRadius: radii.full },
});
