import { useState } from 'react';
import { Button, Card, ErrorBanner, Text } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useOutbox } from '../../../shared/offline/outbox-store';
import { useExportData, useShareExport, useSignOut } from '../hooks/useAccountActions';
import { useMe } from '../hooks/useMe';
import { DeleteAccountSheet } from './DeleteAccountSheet';

const EXPORT_INDENT = 2;

// Export, sign-out and deletion: in the profile, and on the consent screen for someone who withdrew a consent and
// must still reach their data.
export function AccountDataCards() {
  const me = useMe(true).data;
  const exportData = useExportData();
  const shareExport = useShareExport();
  const signOut = useSignOut();
  const [deleting, setDeleting] = useState(false);
  // Signing out erases the workout facts not sent yet (ADR 0016 §6): the client is told first and confirms.
  const unsent = useOutbox((state) => state.entries.filter((entry) => entry.userId === me?.id).length);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const askBeforeSignOut = unsent > 0 && !confirmingSignOut;
  const exportedJson = exportData.data === undefined ? null : JSON.stringify(exportData.data, null, EXPORT_INDENT);

  return (
    <>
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
        {confirmingSignOut && unsent > 0 ? <ErrorBanner message={t('account.signOutUnsent', { count: String(unsent) })} /> : null}
        <Button
          label={confirmingSignOut && unsent > 0 ? t('account.signOutAnyway') : t('common.signOut')}
          variant={confirmingSignOut && unsent > 0 ? 'danger' : 'secondary'}
          loading={signOut.isPending}
          onPress={() => (askBeforeSignOut ? setConfirmingSignOut(true) : signOut.mutate())}
        />
        <Button label={t('account.deleteAccount')} variant="danger" onPress={() => setDeleting(true)} />
      </Card>
      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
    </>
  );
}
