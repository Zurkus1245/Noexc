import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Text, TextField, borders, colors, spacing } from '@noexcuse/ui';
import { CreateFoodEntryRequestSchema, FOOD_LIMITS, type FoodItem, type LocalDate } from '@noexcuse/contracts';
import { entryTotals } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { macroLine } from '../../../shared/forms/macro-form';
import { parseDecimal } from '../../../shared/forms/number-input';
import { t } from '../../../shared/i18n';
import { useAddFoodEntry, useFoodSearch } from '../hooks/useFoods';

interface FoodPickerProps {
  readonly date: LocalDate;
}

// Search → pick a food → enter grams → add. The portion preview uses the same domain math as the server.
export function FoodPicker({ date }: FoodPickerProps) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const search = useFoodSearch(query);

  if (picked !== null) return <GramsForm date={date} food={picked} onDone={() => setPicked(null)} />;

  const items = search.data?.items ?? [];
  const ready = query.trim().length >= FOOD_LIMITS.queryMin;
  return (
    <Card>
      <TextField label={t('food.searchLabel')} value={query} onChangeText={setQuery} autoCorrect={false} placeholder={t('food.searchHint')} />
      {search.isError ? <ApiErrorBanner error={search.error} onRetry={() => void search.refetch()} /> : null}
      {ready && search.isSuccess && items.length === 0 ? <Text tone="muted">{t('food.noResults')}</Text> : null}
      {ready
        ? items.map((item) => (
            <Pressable key={`${item.source}:${item.id}`} accessibilityRole="button" onPress={() => setPicked(item)} style={styles.result}>
              <FoodSummary food={item} />
            </Pressable>
          ))
        : null}
    </Card>
  );
}

function FoodSummary({ food }: { readonly food: FoodItem }) {
  return (
    <View style={styles.summary}>
      <Text variant="label">{food.brand === null ? food.name : `${food.name} · ${food.brand}`}</Text>
      <Text variant="caption" tone="muted">
        {t('food.per100', { line: macroLine(food.values) })}
      </Text>
      <Text variant="caption" tone="muted">
        {t(`food.source.${food.source}`)}
      </Text>
      {food.kcalMismatch ? (
        <Text variant="caption" tone="muted">
          {t('food.mismatch')}
        </Text>
      ) : null}
    </View>
  );
}

interface GramsFormProps {
  readonly date: LocalDate;
  readonly food: FoodItem;
  readonly onDone: () => void;
}

function GramsForm({ date, food, onDone }: GramsFormProps) {
  const [grams, setGrams] = useState('');
  const [entryId] = useState(() => randomUUID());
  const [touched, setTouched] = useState(false);
  const add = useAddFoodEntry();
  const amount = parseDecimal(grams);
  // A source this app version does not know cannot be logged: the parse fails and the button only shows the hint.
  const parsed = CreateFoodEntryRequestSchema.safeParse({ id: entryId, date, source: food.source, foodId: food.id, grams: amount });
  const valid = parsed.success;

  const submit = () => {
    setTouched(true);
    if (parsed.success) add.mutate(parsed.data, { onSuccess: onDone });
  };

  return (
    <Card>
      <FoodSummary food={food} />
      <TextField
        label={t('food.grams')}
        value={grams}
        onChangeText={setGrams}
        keyboardType="decimal-pad"
        error={touched && !valid ? t('food.invalidGrams') : undefined}
      />
      {valid ? <Text>{t('food.preview', { line: macroLine(entryTotals(food.values, amount)) })}</Text> : null}
      {add.isError ? <ApiErrorBanner error={add.error} /> : null}
      <View style={styles.actions}>
        <Button label={t('food.add')} loading={add.isPending} onPress={submit} style={styles.action} />
        <Button label={t('food.cancel')} variant="secondary" onPress={onDone} style={styles.action} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  result: { borderTopWidth: borders.hairline, borderTopColor: colors.divider, paddingVertical: spacing.sm },
  summary: { gap: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
