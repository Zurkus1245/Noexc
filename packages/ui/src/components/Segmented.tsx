import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../tokens';
import { Text } from './Text';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface SegmentedProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}

// One choice out of a few (prototype "seg"): list filters, the sections of a client card.
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.selected]}
          >
            <Text variant="label" style={{ color: selected ? colors.primaryText : colors.textMuted }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const SEGMENT_HEIGHT = 40;

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.full, padding: spacing.xs, gap: spacing.xs },
  segment: { flex: 1, minHeight: SEGMENT_HEIGHT, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  selected: { backgroundColor: colors.primary },
});
