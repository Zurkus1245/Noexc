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
        <Text variant="title" style={styles.greeting}>
          {t('entry.greeting')}
        </Text>
        <Wordmark />
      </View>
      <View style={styles.actions}>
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

// Greeting and wordmark fill the space above; the actions stack at the bottom, within thumb reach.
const styles = StyleSheet.create({
  brand: { flexGrow: 1, justifyContent: 'center', gap: spacing.lg, paddingVertical: spacing.xxl },
  greeting: { textAlign: 'center' },
  actions: { gap: spacing.md },
});
