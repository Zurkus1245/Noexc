import { StyleSheet, View } from 'react-native';
import { Button, Text, colors, radii, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';

// Stands where a removed item was, so the coach sees what went and can bring it back.
export function UndoRow({ message, onUndo }: { readonly message: string; readonly onUndo: () => void }) {
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <Text variant="caption" style={styles.text}>
        {message}
      </Text>
      <Button label={t('plan.undo')} variant="secondary" onPress={onUndo} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border },
  text: { flex: 1 },
});
