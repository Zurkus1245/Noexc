import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, Wheel, spacing, type WheelProps } from '@noexcuse/ui';
import { wheelValues, type WheelRule } from '../forms/wheel-values';

interface RuleWheelProps extends Omit<WheelProps, 'values' | 'label'> {
  readonly caption: string;
  // Spoken instead of the caption when that is too short to stand alone.
  readonly label?: string;
  // Read once, at mount: give the wheel a new key to change the rule or to jump to another value.
  readonly rule: WheelRule;
}

// A wheel over the steps of a plan field, under its caption.
export function RuleWheel({ caption, label = caption, rule, ...wheel }: RuleWheelProps) {
  const [values] = useState(() => wheelValues(rule, wheel.value));
  return (
    <View style={styles.root}>
      <Text variant="caption" tone="muted" style={styles.caption}>
        {caption}
      </Text>
      <Wheel {...wheel} label={label} values={values} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: spacing.xs },
  caption: { textAlign: 'center' },
});
