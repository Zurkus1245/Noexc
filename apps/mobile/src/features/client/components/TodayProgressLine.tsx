import { StyleSheet, View } from 'react-native';
import { Icon, Text, colors, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';

const FLAME_SIZE = 16;

interface TodayProgressLineProps {
  readonly done: number;
  readonly total: number;
  // Shown only when the client wants the streak and it is positive.
  readonly streak: number | null;
}

// "x из y на этой неделе" and, when shown, the workout streak with the flame.
export function TodayProgressLine({ done, total, streak }: TodayProgressLineProps) {
  return (
    <View style={styles.row}>
      <Text variant="caption" tone="muted">
        {t('clientToday.weekProgress', { done: String(done), total: String(total) })}
      </Text>
      {streak === null || streak === 0 ? null : (
        <View style={styles.row}>
          <Text variant="caption" tone="muted">
            {' · '}
          </Text>
          <Icon name="flame" size={FLAME_SIZE} color={colors.accent} />
          <Text variant="caption" style={{ color: colors.accent }}>
            {t('streak.count', { count: String(streak) })}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
});
