import type { ReactNode } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, ErrorBanner, Pill, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { ConsentSettings } from '../../consent/components/ConsentSettings';
import { useMe } from '../hooks/useMe';
import { useDeleteAccount, useExportData, useShareExport, useSignOut } from '../hooks/useAccountActions';

const EXPORT_INDENT = 2;

interface ProfileScreenProps {
  readonly role: 'coach' | 'client';
  // The role's own sections (invite code for a coach, coaches for a client), between the profile and the settings.
  readonly children?: ReactNode;
}

const ROLE_LABEL = { coach: 'onboarding.roleCoach', client: 'onboarding.roleClient' } as const;

// The shared profile frame (prototypes c-profile / t-profile): who, the role's sections, consents, data, account.
export function ProfileScreen({ role, children }: ProfileScreenProps) {
  const me = useMe(true).data;
  const exportData = useExportData();
  const shareExport = useShareExport();
  const deleteAccount = useDeleteAccount();
  const signOut = useSignOut();
  const exportedJson = exportData.data === undefined ? null : JSON.stringify(exportData.data, null, EXPORT_INDENT);

  const confirmDelete = () => {
    Alert.alert(t('account.deleteTitle'), t('account.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteAccount.mutate() },
    ]);
  };

  return (
    <Screen scroll>
      <ScreenHeader title={t('tabs.profile')} />

      <Card>
        <View style={styles.person}>
          <Avatar name={me?.displayName ?? ''} />
          <View style={styles.text}>
            <Text variant="label">{me?.displayName}</Text>
          </View>
          <Pill label={t(ROLE_LABEL[role])} />
        </View>
      </Card>

      {children}

      <Card>
        <ConsentSettings role={role} />
      </Card>

      <Card>
        <Text variant="label">{t('account.dataSection')}</Text>
        <Text variant="caption" tone="muted">
          {t('account.exportHint')}
        </Text>
        <Button
          label={t('account.exportData')}
          variant="secondary"
          loading={exportData.isPending}
          onPress={() => exportData.mutate()}
        />
        {exportData.isError ? <ApiErrorBanner error={exportData.error} onRetry={() => exportData.mutate()} /> : null}
        {exportedJson === null ? null : (
          <>
            <Text variant="caption" selectable>
              {exportedJson}
            </Text>
            <Button label={t('common.share')} variant="secondary" onPress={() => shareExport.mutate(exportedJson)} />
            {shareExport.isError ? <ErrorBanner message={t('account.shareFailed')} /> : null}
          </>
        )}
      </Card>

      <Card>
        <Text variant="label">{t('account.accountSection')}</Text>
        <Button
          label={t('common.signOut')}
          variant="secondary"
          loading={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
        <Button
          label={t('account.deleteAccount')}
          variant="danger"
          loading={deleteAccount.isPending}
          onPress={confirmDelete}
        />
        {deleteAccount.isError ? (
          <ApiErrorBanner error={deleteAccount.error} onRetry={() => deleteAccount.mutate()} />
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
});
