import { Controller, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Stepper, Text, spacing } from '@noexcuse/ui';
import { formatNumber } from '../../../shared/format/number';
import { parseDecimal } from '../../../shared/forms/number-input';
import { t } from '../../../shared/i18n';
import { stepValue, type StepRule } from '../lib/exercise-steps';
import type { PlanControl, PlanFormValues } from '../lib/plan-form';

const EMPTY_VALUE = '—';

interface ExerciseStepperProps {
  readonly control: PlanControl;
  readonly name: Path<PlanFormValues>;
  // Spoken name of the field, used in the button labels ("Sets", "Weight kg (optional)").
  readonly label: string;
  // Visible caption under the stepper.
  readonly caption: string;
  readonly rule: StepRule;
  readonly unit?: string;
}

// Plan field edited with − value +; the form keeps text, so the step writes the same string a keyboard would.
export function ExerciseStepper({ control, name, label, caption, rule, unit }: ExerciseStepperProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const parsed = parseDecimal(String(field.value));
        const current = Number.isFinite(parsed) ? parsed : null;
        const step = (direction: 1 | -1) => {
          const next = stepValue(current, direction, rule);
          field.onChange(next === null ? '' : String(next));
        };
        return (
          <View style={styles.cell}>
            <Stepper
              size="compact"
              value={current === null ? EMPTY_VALUE : formatNumber(current, rule.fractionDigits)}
              unit={unit}
              decrementLabel={t('coach.decrease', { label })}
              incrementLabel={t('coach.increase', { label })}
              onDecrement={() => step(-1)}
              onIncrement={() => step(1)}
            />
            <Text variant="micro" tone="muted">
              {caption}
            </Text>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', gap: spacing.xxs },
});
