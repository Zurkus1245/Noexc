import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Sheet, Stepper, Text, TextField, borders, colors, spacing } from '@noexcuse/ui';
import { CreateFoodEntryRequestSchema, FOOD_LIMITS, type FoodItem, type LocalDate, type MealInput } from '@noexcuse/contracts';
import { entryTotals } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { parseDecimal } from '../../../shared/forms/number-input';
import { formatNumber } from '../../../shared/format/number';
import { mealTitle } from '../../../shared/food/meal-title';
import { t } from '../../../shared/i18n';
import { useAddFoodEntry, useFoodSearch } from '../hooks/useFoods';

const DEFAULT_GRAMS = 100;
const GRAMS_STEP = 10;
const GRAMS_MIN = 10;

interface FoodPickerProps {
  readonly date: LocalDate;
  readonly meal?: MealInput;
}

// Search → pick a food → grams sheet → add. The portion preview uses the same domain math as the server.
export function FoodPicker({ date, meal }: FoodPickerProps) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const search = useFoodSearch(query);

  const items = search.data?.items ?? [];
  const typed = query.trim();
  const ready = typed.length >= FOOD_LIMITS.queryMin;
  return (
    <>
      <Card>
        <TextField
          label={t('food.searchLabel')}
          placeholder={t('food.searchPlaceholder')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
        {typed.length > 0 && !ready ? <Text variant="caption" tone="muted">{t('food.searchHint')}</Text> : null}
        {search.isError ? <ApiErrorBanner error={search.error} onRetry={() => void search.refetch()} /> : null}
        {ready && search.isSuccess && items.length === 0 ? <Text tone="muted">{t('food.noResults')}</Text> : null}
        {ready
          ? items.map((item) => (
              <Pressable
                key={`${item.source}:${item.id}`}
                accessibilityRole="button"
                onPress={() => setPicked(item)}
                style={styles.result}
              >
                <View style={styles.summary}>
                  <Text variant="label">{item.brand === null ? item.name : `${item.name} · ${item.brand}`}</Text>
                  <Text variant="caption" tone="muted">
                    {t('food.resultMeta', { kcal: formatNumber(item.values.kcal, 0), protein: formatNumber(item.values.proteinG) })}
                  </Text>
                </View>
                <Icon name="plus" size={22} color={colors.text} />
              </Pressable>
            ))
          : null}
      </Card>
      <Sheet visible={picked !== null} title={picked?.name ?? ''} onClose={() => setPicked(null)}>
        {picked === null ? null : <GramsBody date={date} meal={meal} food={picked} onDone={() => setPicked(null)} />}
      </Sheet>
    </>
  );
}

interface GramsBodyProps {
  readonly date: LocalDate;
  readonly meal: MealInput | undefined;
  readonly food: FoodItem;
  readonly onDone: () => void;
}

// Mounted per opened food: the entry id is created once per open and reused on retry, so the server dedupes it.
function GramsBody({ date, meal, food, onDone }: GramsBodyProps) {
  // The typed text is the source; steppers write it too. An unparsable or out-of-range text blocks the add button.
  const [text, setText] = useState(String(DEFAULT_GRAMS));
  const typed = parseDecimal(text);
  const grams = Number.isFinite(typed) ? typed : 0;
  const step = (delta: number) => setText(String(Math.min(FOOD_LIMITS.gramsMax, Math.max(GRAMS_MIN, Math.round(grams) + delta))));
  const [entryId] = useState(() => randomUUID());
  const add = useAddFoodEntry();
  const parsed = CreateFoodEntryRequestSchema.safeParse({ id: entryId, date, source: food.source, foodId: food.id, grams, meal });
  const portion = entryTotals(food.values, grams);

  return (
    <>
      <View style={styles.note}>
        <Text variant="caption" tone="muted">
          {t(`food.source.${food.source}`)}
        </Text>
        {food.kcalMismatch ? (
          <Text variant="caption" tone="muted">
            {t('food.mismatch')}
          </Text>
        ) : null}
      </View>
      <Stepper
        value={text}
        onChangeText={setText}
        inputLabel={t('food.gramsInput')}
        unit={t('food.gramsUnit')}
        decrementLabel={t('food.gramsLess')}
        incrementLabel={t('food.gramsMore')}
        onDecrement={() => step(-GRAMS_STEP)}
        onIncrement={() => step(GRAMS_STEP)}
      />
      {parsed.success ? null : (
        <Text variant="caption" tone="danger">
          {t('food.gramsInvalid', { max: formatNumber(FOOD_LIMITS.gramsMax, 0) })}
        </Text>
      )}
      <Text tone="muted">
        {t('food.portionLine', {
          kcal: formatNumber(portion.kcal, 0),
          protein: formatNumber(portion.proteinG),
          fat: formatNumber(portion.fatG),
          carbs: formatNumber(portion.carbsG),
        })}
      </Text>
      {add.isError ? <ApiErrorBanner error={add.error} /> : null}
      <Button
        label={meal === undefined ? t('food.add') : t('meals.addTo', { meal: mealTitle(meal) })}
        loading={add.isPending}
        disabled={!parsed.success}
        onPress={() => {
          if (parsed.success) add.mutate(parsed.data, { onSuccess: onDone });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderTopWidth: borders.hairline,
    borderTopColor: colors.divider,
    paddingVertical: spacing.sm,
  },
  summary: { flex: 1, gap: spacing.xs },
  note: { gap: spacing.xs },
});
