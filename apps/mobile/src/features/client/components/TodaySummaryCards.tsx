import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Meter, Text, spacing } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { dayIntakeKcal } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { formatNumber } from '../../../shared/format/number';
import { dayTargetOf } from '../lib/day-target';
import { useBodyEntries, useMyNutrition } from '../hooks/useHealthRecords';
import { WeightSheet } from './WeightSheet';

// Food eaten today against the target; opens the Nutrition tab.
export function FoodCard({ today }: { readonly today: LocalDate }) {
  const router = useRouter();
  const nutrition = useMyNutrition({ from: today, to: today });

  if (blockingError(nutrition) !== null) return <ApiErrorBanner error={nutrition.error} onRetry={() => void nutrition.refetch()} />;
  if (nutrition.data === undefined) return null;
  const { entries, days } = nutrition.data;
  const eaten = dayIntakeKcal(entries, days.find((day) => day.date === today)?.kcal ?? null);
  const target = dayTargetOf(nutrition.data).content?.kcal;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/nutrition')}>
      <Card>
        <View style={styles.row}>
          <Text variant="label">{t('clientToday.food')}</Text>
          <Text variant="caption" tone="muted">
            {target === undefined
              ? t('clientToday.eatenNoTarget', { eaten: String(eaten) })
              : t('clientToday.eaten', { eaten: String(eaten), target: String(target) })}
          </Text>
        </View>
        {target === undefined ? null : <Meter value={eaten / target} accessibilityLabel={t('clientToday.foodMeter')} />}
      </Card>
    </Pressable>
  );
}

// The latest weight and the entry sheet for today.
export function WeightCard({ today }: { readonly today: LocalDate }) {
  const body = useBodyEntries();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (blockingError(body) !== null) return <ApiErrorBanner error={body.error} onRetry={() => void body.refetch()} />;
  if (body.data === undefined) return null;
  // Entries come newest first; the latest one with a weight is the current weight.
  const entries = body.data.pages.flatMap((page) => page.items);
  const weightKg = entries.find((entry) => entry.weightKg !== null)?.weightKg ?? null;
  return (
    <Card>
      <View style={styles.row}>
        <View>
          <Text variant="label">{t('clientToday.weight')}</Text>
          <Text variant="caption" tone="muted">
            {weightKg === null ? t('clientToday.noWeight') : t('clientToday.weightValue', { kg: formatNumber(weightKg) })}
          </Text>
        </View>
        <Button label={t('clientToday.addWeight')} variant="secondary" onPress={() => setSheetOpen(true)} />
      </View>
      <WeightSheet
        visible={sheetOpen}
        today={today}
        current={entries.find((entry) => entry.date === today) ?? null}
        latestWeightKg={weightKg}
        onClose={() => setSheetOpen(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
});
