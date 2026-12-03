import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Text, colors, spacing } from '@noexcuse/ui';
import { MEALS, type FoodEntry, type MealInput } from '@noexcuse/contracts';
import { groupByMeal, sumTotals } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { formatNumber } from '../../../shared/format/number';
import { mealTitle } from '../../../shared/food/meal-title';
import { t } from '../../../shared/i18n';
import { useDeleteFoodEntry } from '../hooks/useFoods';

interface MealCardsProps {
  readonly entries: readonly FoodEntry[];
  readonly onAdd: (meal: MealInput) => void;
}

// One card per meal of the day with its kcal sum and an add button; entries without a known meal get a last card.
export function MealCards({ entries, onAdd }: MealCardsProps) {
  const remove = useDeleteFoodEntry();
  const groups = groupByMeal(entries);
  return (
    <>
      {MEALS.map((meal) => (
        <MealCard
          key={meal}
          title={mealTitle(meal)}
          entries={groups[meal]}
          deleting={remove.isPending}
          onDelete={(id) => remove.mutate(id)}
          onAdd={() => onAdd(meal)}
        />
      ))}
      {groups.none.length > 0 ? (
        <MealCard title={mealTitle('none')} entries={groups.none} deleting={remove.isPending} onDelete={(id) => remove.mutate(id)} />
      ) : null}
      {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
      <Text variant="caption" tone="muted">
        {t('food.disclaimer')}
      </Text>
    </>
  );
}

interface MealCardProps {
  readonly title: string;
  readonly entries: readonly FoodEntry[];
  readonly deleting: boolean;
  readonly onDelete: (id: string) => void;
  readonly onAdd?: () => void;
}

function MealCard({ title, entries, deleting, onDelete, onAdd }: MealCardProps) {
  const kcal = sumTotals(entries.map((entry) => entry.totals)).kcal;
  return (
    <Card>
      <View style={styles.header}>
        <Text variant="heading">{title}</Text>
        <Text tone="muted">{t('food.eatenOnly', { eaten: formatNumber(kcal, 0) })}</Text>
      </View>
      {entries.map((entry) => (
        <View key={entry.id} style={styles.row}>
          <View style={styles.text}>
            <Text>{entry.name}</Text>
            <Text variant="caption" tone="muted">
              {t('food.entryMeta', { grams: formatNumber(entry.grams), kcal: formatNumber(entry.totals.kcal, 0) })}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('food.deleteEntry', { name: entry.name })}
            accessibilityState={{ disabled: deleting }}
            disabled={deleting}
            onPress={() => onDelete(entry.id)}
            hitSlop={spacing.sm}
            style={styles.close}
          >
            <Icon name="close" size={20} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}
      {onAdd === undefined ? null : <Button label={t('food.add')} variant="secondary" onPress={onAdd} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
