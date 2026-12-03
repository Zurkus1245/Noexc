import { StyleSheet, View } from 'react-native';
import { Button, Card, Text, spacing } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useSetClientFlag } from '../hooks/useCoachActions';

// The client's flag (an injury or a limit) on top of the client card; the coach clears it here.
export function FlagBanner({ clientId, flag }: { readonly clientId: string; readonly flag: string }) {
  const setFlag = useSetClientFlag(clientId);
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text variant="label">{flag}</Text>
          <Text variant="caption" tone="muted">
            {t('flag.banner')}
          </Text>
        </View>
        <Button label={t('flag.clear')} variant="secondary" disabled={setFlag.isPending} onPress={() => setFlag.mutate(null)} />
      </View>
      {setFlag.isError ? <ApiErrorBanner error={setFlag.error} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
