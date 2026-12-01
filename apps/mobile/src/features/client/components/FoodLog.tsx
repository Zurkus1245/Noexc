import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, Text, colors, spacing } from '@noexcuse/ui';
import type { FoodEntry } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { useDeleteFoodEntry } from '../hooks/useFoods';

// Today's logged portions. Each row keeps its own snapshot values; meals are not grouped until the backend has them.
export function FoodLog({ entries }: { readonly entries: readonly FoodEntry[] }) {
  const remove = useDeleteFoodEntry();
  return (
    <Card>
      <Text variant="heading">{t('food.todayLog')}</Text>
      {entries.length === 0 ? <Text tone="muted">{t('food.todayEmpty')}</Text> : null}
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
            accessibilityState={{ disabled: remove.isPending }}
            disabled={remove.isPending}
            onPress={() => remove.mutate(entry.id)}
            hitSlop={spacing.sm}
            style={styles.close}
          >
            <Icon name="close" size={20} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}
      {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
      <Text variant="caption" tone="muted">
        {t('food.disclaimer')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
