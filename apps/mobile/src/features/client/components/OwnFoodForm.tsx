import { zodResolver } from '@hookform/resolvers/zod';
import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, Text, TextField } from '@noexcuse/ui';
import { FOOD_LIMITS, FoodValuesSchema } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { MacroFields } from '../../../shared/components/MacroFields';
import { macroFormSchema, macroFormValues, toMacroValues, type MacroFormValues } from '../../../shared/forms/macro-form';
import { t } from '../../../shared/i18n';
import { useCreateOwnFood } from '../hooks/useFoods';

type OwnFoodFormValues = MacroFormValues & { name: string };

// The cross-field rule (P + F + C ≤ 100 g) comes from the contract, so form and server refuse the same values.
const ownFoodSchema = macroFormSchema('food')
  .extend({ name: z.string().trim().min(FOOD_LIMITS.nameMin).max(FOOD_LIMITS.nameMax) })
  .refine((values) => FoodValuesSchema.safeParse(toMacroValues(values)).success, { path: ['carbsG'], error: 'over100' });

export function OwnFoodForm() {
  const [run, setRun] = useState(0);
  const create = useCreateOwnFood();
  const [id, setId] = useState(() => randomUUID());
  const form = useForm<OwnFoodFormValues>({ resolver: zodResolver(ownFoodSchema), defaultValues: { name: '', ...macroFormValues(null) } });
  const overLimit = form.formState.errors.carbsG?.message === 'over100';

  const submit = form.handleSubmit((values) =>
    create.mutate(
      { id, name: values.name.trim(), values: toMacroValues(values) },
      {
        onSuccess: () => {
          form.reset({ name: '', ...macroFormValues(null) });
          setId(randomUUID());
          setRun((value) => value + 1);
        },
      },
    ),
  );

  return (
    <Card>
      <Text variant="heading">{t('food.ownTitle')}</Text>
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label={t('food.ownName')}
            value={field.value}
            onChangeText={field.onChange}
            maxLength={FOOD_LIMITS.nameMax}
            error={fieldState.error === undefined ? undefined : t('food.invalidName')}
          />
        )}
      />
      <MacroFields control={form.control} limits="food" />
      {overLimit ? <Text tone="danger">{t('food.macrosOver100')}</Text> : null}
      {create.isError ? <ApiErrorBanner error={create.error} /> : null}
      {run > 0 && !create.isPending ? (
        <Text tone="muted" accessibilityLiveRegion="polite">
          {t('food.ownSaved')}
        </Text>
      ) : null}
      <Button label={t('food.ownSave')} loading={create.isPending} onPress={() => void submit()} />
    </Card>
  );
}
