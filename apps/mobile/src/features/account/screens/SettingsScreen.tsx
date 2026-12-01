import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { Avatar, Button, Card, ErrorBanner, Screen, ScreenHeader, Text } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { ConsentSettings } from '../../consent/components/ConsentSettings';
import { useMe } from '../hooks/useMe';
import { useDeleteAccount, useExportData, useShareExport, useSignOut } from '../hooks/useAccountActions';

const EXPORT_INDENT = 2;

export function SettingsScreen() {
  const router = useRouter();
  const me = useMe(true).data;
  const role = me?.role;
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
      <ScreenHeader
        title={t('tabs.profile')}
        eyebrow={me?.displayName}
        trailing={me === undefined ? undefined : <Avatar name={me.displayName} />}
      />

      {role === 'client' ? (
        <Card>
          <Text variant="label">{t('profile.coachSection')}</Text>
          <Button label={t('profile.myCoaches')} variant="secondary" onPress={() => router.navigate('/links')} />
          <Button label={t('profile.enterCode')} variant="secondary" onPress={() => router.navigate('/redeem')} />
        </Card>
      ) : null}
      {role === 'coach' ? (
        <Button label={t('profile.inviteClient')} onPress={() => router.navigate('/invite')} />
      ) : null}

      {role === 'coach' || role === 'client' ? (
        <Card>
          <ConsentSettings role={role} />
        </Card>
      ) : null}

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
