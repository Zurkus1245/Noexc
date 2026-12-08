import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, Meter, Text, TextField, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { NUTRITION_LIMITS, NutritionTargetContentSchema, type CoachNutritionResponse, type FoodEntry, type LocalDate, type NutritionTarget } from '@noexcuse/contracts';
import {
  KCAL_PER_G,
  MEAL_KEYS,
  addDays,
  groupByMeal,
  sumTotals,
  isBelowMinKcal,
  macroKcal,
} from '@noexcuse/domain';
import { useApi } from '../../../shared/api/api-context';
import { blockingError, isVersionConflictError } from '../../../shared/api/api-error';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { EditConflict } from '../../../shared/components/EditConflict';
import { MacroFields } from '../../../shared/components/MacroFields';
import { confirmLowKcal } from '../../../shared/components/confirm';
import { macroFormSchema, macroFormValues, macroLine, type MacroFormValues } from '../../../shared/forms/macro-form';
import { parseDecimal } from '../../../shared/forms/number-input';
import { formatNumber } from '../../../shared/format/number';
import { mealTitle } from '../../../shared/food/meal-title';
import { t } from '../../../shared/i18n';
import { coachNutritionQuery, coachNutritionQueryKey } from '../api/coach-api';

const INTAKE_DAYS = 14;

type TargetFormValues = MacroFormValues & { text: string };

// The coach types grams only; kcal is derived as 4P + 4C + 9F on save (and the server checks it), so its field is not validated.
const targetFormSchema = macroFormSchema('target').extend({ kcal: z.string(), text: z.string().max(NUTRITION_LIMITS.textMax) });

interface NutritionTargetCardProps {
  readonly clientId: string;
  readonly today: LocalDate;
}

// The coach sets the daily target by hand (no automatic calculation in MVP) and sees the client's recent intake.
export function NutritionTargetCard({ clientId, today }: NutritionTargetCardProps) {
  const api = useApi();
  const nutrition = useQuery(coachNutritionQuery(api, clientId, { from: addDays(today, 1 - INTAKE_DAYS), to: today }));

  if (blockingError(nutrition) !== null) return <ApiErrorBanner error={nutrition.error} onRetry={() => void nutrition.refetch()} />;
  if (nutrition.data === undefined) return null;

  const { target, days, entries } = nutrition.data;
  const foodDays = [...new Set(entries.map((entry) => entry.date))].reverse();
  const eaten = sumTotals(entries.filter((entry) => entry.date === today).map((entry) => entry.totals));
  return (
    <Card>
      <Text variant="heading">{t('nutrition.coachTitle')}</Text>
      <Text variant="caption" tone="muted">
        {t('nutrition.disclaimer')}
      </Text>
      {target.content === null ? null : <TodayMeters eaten={eaten} target={target.content} />}
      <TargetForm clientId={clientId} target={target} />
      <Text variant="label">{t('nutrition.intake')}</Text>
      {days.length === 0 && entries.length === 0 ? <Text tone="muted">{t('nutrition.noDays')}</Text> : null}
      {foodDays.map((date) => (
        <CoachFoodDay key={`food-${date}`} date={date} entries={entries.filter((entry) => entry.date === date)} />
      ))}
      {[...days].reverse().map((day) => (
        <Text key={day.date}>{`${day.date} · ${macroLine(day)}`}</Text>
      ))}
    </Card>
  );
}

interface CoachFoodDayProps {
  readonly date: LocalDate;
  readonly entries: readonly FoodEntry[];
}

// The day's food total, then its meals with their own totals; entries without a known meal are listed last.
function CoachFoodDay({ date, entries }: CoachFoodDayProps) {
  const groups = groupByMeal(entries);
  return (
    <>
      <Text>{t('food.coachDay', { date, line: macroLine(sumTotals(entries.map((entry) => entry.totals))) })}</Text>
      {MEAL_KEYS.filter((meal) => groups[meal].length > 0).map((meal) => (
        <Text key={`${date}-${meal}`} tone="muted">
          {t('meals.coachMeal', { meal: mealTitle(meal), line: macroLine(sumTotals(groups[meal].map((entry) => entry.totals))) })}
        </Text>
      ))}
    </>
  );
}

interface TodayMetersProps {
  readonly eaten: { readonly kcal: number; readonly proteinG: number };
  readonly target: { readonly kcal: number; readonly proteinG: number };
}

// Prototype t-client food tab: today's kcal against the target, and protein as an informative second bar.
function TodayMeters({ eaten, target }: TodayMetersProps) {
  return (
    <View style={styles.meters}>
      <View style={styles.line}>
        <Text>{t('coach.eatenToday')}</Text>
        <Text>{t('coach.eatenValue', { eaten: formatNumber(eaten.kcal, 0), target: formatNumber(target.kcal, 0) })}</Text>
      </View>
      <Meter value={eaten.kcal / target.kcal} accessibilityLabel={t('coach.eatenToday')} />
      <View style={styles.line}>
        <Text>{t('coach.protein')}</Text>
        <Text>{t('coach.proteinValue', { protein: formatNumber(eaten.proteinG, 0), target: formatNumber(target.proteinG, 0) })}</Text>
      </View>
      <Meter value={eaten.proteinG / target.proteinG} tone="info" accessibilityLabel={t('coach.protein')} />
    </View>
  );
}

const targetFormValues = (target: NutritionTarget): TargetFormValues => ({
  ...macroFormValues(target.content),
  text: target.content?.text ?? '',
});

interface SaveTarget {
  readonly baseVersion: number;
  readonly content: z.infer<typeof NutritionTargetContentSchema>;
}

// A newer target replaces an untouched form; over unsaved edits it is a conflict the coach resolves (EditConflict).
function TargetForm({ clientId, target }: { readonly clientId: string; readonly target: NutritionTarget }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  const save = useMutation({
    mutationFn: (body: SaveTarget) => api.coach.putNutritionTarget(clientId, body, { idempotencyKey: key.keyFor(body) }),
    onSuccess: (saved) =>
      queryClient.setQueriesData<CoachNutritionResponse>({ queryKey: coachNutritionQueryKey(clientId) }, (loaded) =>
        loaded === undefined ? loaded : { ...loaded, target: saved },
      ),
    onSettled: (_data, error) => {
      key.settle(error);
      // Success shows the new version; a conflict loads the one that won, next to the coach's edits.
      if (error === null || isVersionConflictError(error)) void queryClient.invalidateQueries({ queryKey: coachNutritionQueryKey(clientId) });
    },
  });
  const form = useForm<TargetFormValues>({
    resolver: zodResolver(targetFormSchema),
    defaultValues: targetFormValues(target),
  });
  const watched = useWatch({ control: form.control });
  const [baseVersion, setBaseVersion] = useState(target.version);
  const { reset } = form;
  const { isDirty } = form.formState;
  const outdated = isDirty && !save.isPending && target.version !== baseVersion;

  const startFrom = (next: NutritionTarget) => {
    setBaseVersion(next.version);
    reset(targetFormValues(next));
  };

  useEffect(() => {
    if (!isDirty) startFrom(target);
  }, [target.version, isDirty, reset]);

  const submitOver = (version: number) =>
    form.handleSubmit(async (values) => {
      const macros = { proteinG: parseDecimal(values.proteinG), fatG: parseDecimal(values.fatG), carbsG: parseDecimal(values.carbsG) };
      const content = { ...macros, kcal: macroKcal(macros), text: values.text.trim() === '' ? null : values.text.trim() };
      if (target.minKcalWarning !== null && isBelowMinKcal(content.kcal, target.minKcalWarning) && !(await confirmLowKcal(target.minKcalWarning))) {
        return;
      }
      save.mutate({ baseVersion: version, content }, { onSuccess: startFrom });
    })();

  const takeCurrent = () => {
    save.reset();
    startFrom(target);
  };

  return (
    <>
      {target.content === null ? <Text tone="muted">{t('nutrition.noTarget')}</Text> : null}
      <MacroFields control={form.control} limits="target" kcalField={false} />
      <TargetKcal values={watched} />
      <Controller
        control={form.control}
        name="text"
        render={({ field, fieldState }) => (
          <TextField
            label={t('nutrition.text')}
            value={field.value}
            onChangeText={field.onChange}
            maxLength={NUTRITION_LIMITS.textMax}
            multiline
            error={fieldState.error === undefined ? undefined : t('form.invalid')}
          />
        )}
      />
      {save.isError && !outdated ? <ApiErrorBanner error={save.error} /> : null}
      {outdated ? (
        <EditConflict
          baseVersion={baseVersion}
          currentVersion={target.version}
          changes={target.content === null ? [] : [macroLine(target.content), ...(target.content.text === null ? [] : [target.content.text])]}
          saving={save.isPending}
          onKeepMine={() => void submitOver(target.version)}
          onTakeCurrent={takeCurrent}
        />
      ) : (
        <Button label={t('common.save')} loading={save.isPending} onPress={() => void submitOver(baseVersion)} />
      )}
    </>
  );
}

// The target's kcal from the typed grams: the total, then what each macro gives (4, 9 and 4 kcal per gram).
function TargetKcal({ values }: { readonly values: Partial<TargetFormValues> }) {
  const [proteinG, fatG, carbsG] = [values.proteinG, values.fatG, values.carbsG].map((value) => parseDecimal(value ?? ''));
  if (proteinG === undefined || fatG === undefined || carbsG === undefined || ![proteinG, fatG, carbsG].every(Number.isFinite)) return null;
  return (
    <>
      <Text variant="heading">{t('nutrition.targetKcal', { kcal: formatNumber(macroKcal({ proteinG, fatG, carbsG }), 0) })}</Text>
      <Text variant="caption" tone="muted">
        {t('nutrition.macroKcal', {
          protein: formatNumber(proteinG * KCAL_PER_G.protein, 0),
          fat: formatNumber(fatG * KCAL_PER_G.fat, 0),
          carbs: formatNumber(carbsG * KCAL_PER_G.carbs, 0),
        })}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  meters: { gap: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
