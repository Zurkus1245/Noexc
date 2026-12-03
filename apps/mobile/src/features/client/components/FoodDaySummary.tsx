import { StyleSheet, View } from 'react-native';
import { Card, Meter, Text, spacing } from '@noexcuse/ui';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';

export interface DayTarget {
  readonly kcal: number;
  readonly proteinG: number;
}

interface FoodDaySummaryProps {
  readonly eatenKcal: number;
  readonly eatenProteinG: number;
  // Null when no norm applies: the day shows only what was eaten.
  readonly target: DayTarget | null;
  // The target is the automatic norm, not a coach's: it is labelled as reference, not medical advice.
  readonly automatic?: boolean;
}

const share = (eaten: number, target: number): number => (target > 0 ? eaten / target : 0);

// Today against the coach target. Over target is not an error: the meter stops at full, the text says by how much.
export function FoodDaySummary({ eatenKcal, eatenProteinG, target, automatic = false }: FoodDaySummaryProps) {
  if (target === null) {
    return (
      <Card>
        <View style={styles.row}>
          <Text variant="heading">{t('food.noNorm')}</Text>
          <Text tone="muted">{t('food.eatenOnly', { eaten: formatNumber(eatenKcal, 0) })}</Text>
        </View>
      </Card>
    );
  }

  const left = target.kcal - eatenKcal;
  const kcalLine = left >= 0 ? t('food.remaining', { kcal: formatNumber(left, 0) }) : t('food.overTarget', { kcal: formatNumber(-left, 0) });
  return (
    <Card>
      <View style={styles.row}>
        <Text variant="heading">{kcalLine}</Text>
        <Text tone="muted">
          {t('food.eatenOfTarget', { eaten: formatNumber(eatenKcal, 0), target: formatNumber(target.kcal, 0) })}
        </Text>
      </View>
      <Meter value={share(eatenKcal, target.kcal)} accessibilityLabel={t('food.eatenOfTarget', { eaten: formatNumber(eatenKcal, 0), target: formatNumber(target.kcal, 0) })} />
      <View style={styles.row}>
        <Text>{t('food.protein')}</Text>
        <Text tone="muted">
          {t('food.proteinOfTarget', { protein: formatNumber(eatenProteinG), target: formatNumber(target.proteinG) })}
        </Text>
      </View>
      <Meter
        tone="info"
        value={share(eatenProteinG, target.proteinG)}
        accessibilityLabel={t('food.proteinOfTarget', { protein: formatNumber(eatenProteinG), target: formatNumber(target.proteinG) })}
      />
      {automatic ? <Text variant="caption" tone="muted">{t('survey.normNote')}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
});
