import { OptionCard, Text, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { t, type MessageKey } from '../../../shared/i18n';

export interface ChoiceOption<T extends string> {
  readonly value: T;
  readonly labelKey: MessageKey;
}

interface ChoiceStepProps<T extends string> {
  readonly title: string;
  readonly options: readonly ChoiceOption<T>[];
  readonly selected: T | null;
  readonly onSelect: (value: T) => void;
}

// One answer out of a few, one per screen (goal, experience): selection is a radio group.
export function ChoiceStep<T extends string>({ title, options, selected, onSelect }: ChoiceStepProps<T>) {
  return (
    <View style={styles.column}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {options.map((option) => (
          <OptionCard
            key={option.value}
            label={t(option.labelKey)}
            selected={selected === option.value}
            onPress={() => onSelect(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: spacing.md },
  options: { gap: spacing.sm },
});
