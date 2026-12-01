import { Button, Sheet, Text } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useDeleteAccount } from '../hooks/useAccountActions';

interface DeleteAccountSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
}

// Deletion is irreversible, so it is confirmed here; the session ends once the account is gone.
export function DeleteAccountSheet({ visible, onClose }: DeleteAccountSheetProps) {
  const deleteAccount = useDeleteAccount();
  return (
    <Sheet visible={visible} title={t('profile.deleteTitle')} onClose={onClose}>
      <Text tone="muted">{t('profile.deleteBody')}</Text>
      {deleteAccount.isError ? (
        <ApiErrorBanner error={deleteAccount.error} onRetry={() => deleteAccount.mutate()} />
      ) : null}
      <Button
        label={t('common.delete')}
        variant="danger"
        loading={deleteAccount.isPending}
        onPress={() => deleteAccount.mutate()}
      />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}
