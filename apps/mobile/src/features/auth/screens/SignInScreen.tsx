import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, ErrorBanner, Screen, Sheet, Text, Wordmark, spacing } from '@noexcuse/ui';
import { isDevLoginEnabled, isEmailAuthMode } from '../../../config/env';
import { t } from '../../../shared/i18n';
import { clearStoredSession, useSession } from '../../../shared/session/session-store';
import { DevLoginForm } from '../components/DevLoginForm';
import { EmailSignInForm } from '../components/EmailSignInForm';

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
            onRetry={() => void clearStoredSession()}
          />
        ) : null}
        <SignInMethod />
      </View>
    </Screen>
  );
}

function SignInMethod() {
  if (isEmailAuthMode()) return <EmailSignInForm />;
  if (isDevLoginEnabled()) return <DevLogin />;
  return <Text tone="muted">{t('auth.unavailable')}</Text>;
}

// Not part of the product's sign-in: a quiet link in development builds, with the form in a sheet behind it.
function DevLogin() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={t('auth.devLoginOpen')} variant="ghost" onPress={() => setOpen(true)} />
      <Sheet visible={open} title={t('auth.devLoginOpen')} onClose={() => setOpen(false)}>
        <DevLoginForm />
      </Sheet>
    </>
  );
}

// Greeting and wordmark fill the space above; the actions stack at the bottom, within thumb reach.
const styles = StyleSheet.create({
  brand: { flexGrow: 1, justifyContent: 'center', gap: spacing.lg, paddingVertical: spacing.xxl },
  greeting: { textAlign: 'center' },
  actions: { gap: spacing.md },
});
