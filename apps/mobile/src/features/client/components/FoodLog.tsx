import { StyleSheet, View } from 'react-native';
import { Button, Card, Text, spacing } from '@noexcuse/ui';
import type { FoodEntry } from '@noexcuse/contracts';
import { sumTotals } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { macroLine } from '../../../shared/forms/macro-form';
import { t } from '../../../shared/i18n';
import { useDeleteFoodEntry } from '../hooks/useFoods';

// The day's logged portions and their sum; each entry shows its own snapshot values.
export function FoodLog({ entries }: { readonly entries: readonly FoodEntry[] }) {
  const remove = useDeleteFoodEntry();
  return (
    <Card>
      <Text variant="heading">{t('food.todayLog')}</Text>
      {entries.length === 0 ? <Text tone="muted">{t('food.todayEmpty')}</Text> : null}
      {entries.map((entry) => (
        <View key={entry.id} style={styles.row}>
          <Text style={styles.text}>{t('food.entry', { name: entry.name, grams: String(entry.grams), line: macroLine(entry.totals) })}</Text>
          <Button label={t('common.delete')} variant="secondary" disabled={remove.isPending} onPress={() => remove.mutate(entry.id)} />
        </View>
      ))}
      {entries.length === 0 ? null : <Text variant="label">{t('food.daySum', { line: macroLine(sumTotals(entries.map((entry) => entry.totals))) })}</Text>}
      {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
      <Text variant="caption" tone="muted">
        {t('food.disclaimer')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
  text: { flexShrink: 1 },
});
