import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ErrorBanner, Screen, Text, Wordmark, spacing } from '@noexcuse/ui';
import { isDevLoginEnabled } from '../../../config/env';
import { t } from '../../../shared/i18n';
import { clearStoredToken, useSession } from '../../../shared/session/session-store';
import { DevLoginForm } from '../components/DevLoginForm';

export function SignInScreen() {
  const token = useSession((state) => state.token);
  const storedTokenNotRemoved = useSession((state) => state.storedTokenNotRemoved);
  if (token !== null) return <Redirect href="/" />;

  return (
    <Screen scroll>
      <View style={styles.brand}>
        <Wordmark />
        <Text tone="muted" style={styles.tagline}>
          {t('auth.tagline')}
        </Text>
      </View>
      <View style={styles.form}>
        <Text variant="heading" accessibilityRole="header">
          {t('auth.signInTitle')}
        </Text>
        {storedTokenNotRemoved ? (
          <ErrorBanner
            message={t('session.signOutFailed')}
            retryLabel={t('common.retry')}
            onRetry={() => void clearStoredToken()}
          />
        ) : null}
        {isDevLoginEnabled() ? <DevLoginForm /> : <Text tone="muted">{t('auth.unavailable')}</Text>}
      </View>
    </Screen>
  );
}

// The brand fills the free space above, so the form sits low, within thumb reach.
const styles = StyleSheet.create({
  brand: { flexGrow: 1, justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  tagline: { textAlign: 'center' },
  form: { gap: spacing.md },
});
