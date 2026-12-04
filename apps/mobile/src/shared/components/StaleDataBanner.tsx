import { ErrorBanner, colors, spacing } from '@noexcuse/ui';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoment } from '../format/moment';
import { t } from '../i18n';
import { useStaleData } from '../query/useStaleData';

// Above every screen: what is shown was loaded earlier and the server does not answer now.
export function StaleDataBanner() {
  const { staleSince, recheck } = useStaleData();
  if (staleSince === null) return null;
  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <ErrorBanner message={t('connection.stale', { time: formatMoment(staleSince, Date.now()) })} retryLabel={t('common.retry')} onRetry={recheck} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
});
