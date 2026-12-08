import { Controller, type Path } from 'react-hook-form';
import { parseDecimal } from '../../../shared/forms/number-input';
import { stepValue, type StepRule } from '../../../shared/forms/exercise-steps';
import { t } from '../../../shared/i18n';
import { ValueStepper } from '../../../shared/components/ValueStepper';
import type { PlanControl, PlanFormValues } from '../lib/plan-form';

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

// Plan field edited with − value + or typed on the number pad. The form keeps the text as typed (a half-typed 12, stays
// as is) and the plan schema checks it on save.
export function ExerciseStepper({ control, name, label, caption, rule, unit }: ExerciseStepperProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const parsed = parseDecimal(String(field.value));
        const current = Number.isFinite(parsed) ? parsed : null;
        const step = (direction: 1 | -1) => {
          const next = stepValue(current, direction, rule);
          field.onChange(next === null ? '' : String(next));
        };
        return (
          <ValueStepper
            value={String(field.value)}
            caption={caption}
            unit={unit}
            decrementLabel={t('coach.decrease', { label })}
            incrementLabel={t('coach.increase', { label })}
            onDecrement={() => step(-1)}
            onIncrement={() => step(1)}
            onChangeText={field.onChange}
            inputLabel={label}
            error={fieldState.error === undefined ? undefined : t('form.invalid')}
          />
        );
      }}
    />
  );
}
