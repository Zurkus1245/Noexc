import { StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Text, colors, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';

const ICON_SIZE = 22;

interface EmptyDayCardProps {
  readonly onPick: () => void;
}

// A training day from today on without a workout: the way to choose one.
export function EmptyDayCard({ onPick }: EmptyDayCardProps) {
  return (
    <Card>
      <View style={styles.row}>
        <Icon name="plus" size={ICON_SIZE} color={colors.accent} />
        <View style={styles.text}>
          <Text variant="heading">{t('clientToday.noWorkout')}</Text>
          <Text variant="caption" tone="muted">
            {t('ownWeek.emptyHint')}
          </Text>
        </View>
      </View>
      <Button variant="secondary" label={t('ownWeek.chooseWorkout')} onPress={onPick} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xs },
});
